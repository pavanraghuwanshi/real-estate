import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import mongoose from 'mongoose';

const {
  mockGetAuthenticatedContext,
  mockConnectToDatabase,
  mockListDomains,
  mockCreateDomain,
  mockGetDomainById,
  mockUpdateDomain,
  mockSetPrimaryDomain,
  mockDeleteDomain,
  mockResolveTenantByHostname,
  mockGetPublicProperties,
  mockGetPublicPropertyBySlug,
  mockResolveAdminByHostOrSlug,
  mockIngestWebsiteInquiry,
  mockRoleFind,
  mockUserFind,
} = vi.hoisted(() => ({
  mockGetAuthenticatedContext: vi.fn(),
  mockConnectToDatabase: vi.fn().mockResolvedValue(undefined),
  mockListDomains: vi.fn(),
  mockCreateDomain: vi.fn(),
  mockGetDomainById: vi.fn(),
  mockUpdateDomain: vi.fn(),
  mockSetPrimaryDomain: vi.fn(),
  mockDeleteDomain: vi.fn(),
  mockResolveTenantByHostname: vi.fn(),
  mockGetPublicProperties: vi.fn(),
  mockGetPublicPropertyBySlug: vi.fn(),
  mockResolveAdminByHostOrSlug: vi.fn(),
  mockIngestWebsiteInquiry: vi.fn(),
  mockRoleFind: vi.fn(),
  mockUserFind: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({
  getAuthenticatedContext: mockGetAuthenticatedContext,
}));

vi.mock('@/lib/mongodb/db', () => ({
  connectToDatabase: mockConnectToDatabase,
}));

vi.mock('@/models/Role', () => ({
  Role: { find: mockRoleFind },
}));

vi.mock('@/models/User', () => ({
  User: { find: mockUserFind },
}));

vi.mock('@/services/domainService', async () => {
  const actual = await vi.importActual<typeof import('@/services/domainService')>(
    '@/services/domainService',
  );
  return {
    DomainServiceError: actual.DomainServiceError,
    listDomains: mockListDomains,
    createDomain: mockCreateDomain,
    getDomainById: mockGetDomainById,
    updateDomain: mockUpdateDomain,
    setPrimaryDomain: mockSetPrimaryDomain,
    deleteDomain: mockDeleteDomain,
    resolveTenantByHostname: mockResolveTenantByHostname,
  };
});

vi.mock('@/services/publicPortalService', () => ({
  getPublicProperties: mockGetPublicProperties,
  getPublicPropertyBySlug: mockGetPublicPropertyBySlug,
  resolveAdminByHostOrSlug: mockResolveAdminByHostOrSlug,
}));

vi.mock('@/services/leadIngestionService', () => ({
  ingestWebsiteInquiry: mockIngestWebsiteInquiry,
}));

import { GET as listDomainsHandler, POST as createDomainHandler } from '@/app/api/domains/route';
import {
  GET as getDomainHandler,
  PATCH as patchDomainHandler,
  DELETE as deleteDomainHandler,
} from '@/app/api/domains/[id]/route';
import { POST as setupDomainHandler } from '@/app/api/domains/[id]/setup/route';
import { POST as restoreDomainHandler } from '@/app/api/domains/[id]/restore/route';
import { GET as publicPropertiesHandler } from '@/app/api/public/properties/route';
import { GET as publicPropertyDetailHandler } from '@/app/api/public/properties/[slug]/route';
import { POST as publicInquiriesHandler } from '@/app/api/public/inquiries/route';
import { DomainServiceError } from '@/services/domainService';

const ALL_CMS = [{ module: 'website_cms', actions: ['view', 'create', 'edit', 'delete'] }];

describe('Integration: Custom Domains API & Multi-Tenant Public Route Isolation', () => {
  const superAdminId = new mongoose.Types.ObjectId().toString();
  const agency1Id = new mongoose.Types.ObjectId().toString();
  const agency2Id = new mongoose.Types.ObjectId().toString();
  const domain1Id = new mongoose.Types.ObjectId().toString();
  const domain2Id = new mongoose.Types.ObjectId().toString();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Dashboard /api/domains & /api/domains/[id] RBAC', () => {
    it('rejects unauthenticated requests with 401 and non-admin roles with 403', async () => {
      mockGetAuthenticatedContext.mockResolvedValueOnce(null);
      const unauthRes = await listDomainsHandler(
        new NextRequest('http://localhost:3000/api/domains'),
      );
      expect(unauthRes.status).toBe(401);

      mockGetAuthenticatedContext.mockResolvedValueOnce({
        user: { _id: agency1Id },
        role: { slug: 'sales_executive' },
      });
      const forbiddenRes = await listDomainsHandler(
        new NextRequest('http://localhost:3000/api/domains'),
      );
      expect(forbiddenRes.status).toBe(403);
    });

    it('is closed to agency admins: the web server is shared, so only the Super Admin handles domains', async () => {
      mockGetAuthenticatedContext.mockResolvedValue({ user: { _id: agency1Id }, role: { slug: 'admin', permissions: ALL_CMS } });
      mockGetDomainById.mockResolvedValue({ id: domain1Id, agencyId: agency1Id, hostname: 'portal.agency1.com' });
      const url = `http://localhost:3000/api/domains/${domain1Id}`;
      const ctx = { params: Promise.resolve({ id: domain1Id }) };
      const json = (method: string, body: object) =>
        ({ method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) as any;
      const answers = [
        await listDomainsHandler(new NextRequest('http://localhost:3000/api/domains')),
        await createDomainHandler(new NextRequest('http://localhost:3000/api/domains', json('POST', { hostname: 'a.com' }))),
        await getDomainHandler(new NextRequest(url), ctx),
        await patchDomainHandler(new NextRequest(url, json('PATCH', { isActive: false })), ctx),
        await deleteDomainHandler(new NextRequest(url, { method: 'DELETE' }), ctx),
        await setupDomainHandler(new NextRequest(`${url}/setup`, { method: 'POST' }), ctx),
        await restoreDomainHandler(new NextRequest(`${url}/restore`, { method: 'POST' }), ctx),
      ];
      expect(answers.map((r) => r!.status)).toEqual([403, 403, 403, 403, 403, 403, 403]);
      expect(mockListDomains).not.toHaveBeenCalled();
      expect(mockDeleteDomain).not.toHaveBeenCalled();
    });

    it('lets super_admin list any agency', async () => {
      // Super Admin can filter by agency2Id and request includeAgencies=true
      mockGetAuthenticatedContext.mockResolvedValueOnce({
        user: { _id: superAdminId },
        role: { slug: 'super_admin', permissions: ALL_CMS },
      });
      mockListDomains.mockResolvedValueOnce({
        domains: [{ id: domain2Id, agencyId: agency2Id, hostname: 'portal.agency2.com' }],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      });
      mockRoleFind.mockReturnValue({
        select: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue([{ _id: new mongoose.Types.ObjectId() }]),
      });
      mockUserFind.mockReturnValue({
        select: vi.fn().mockReturnThis(),
        sort: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue([
          {
            _id: new mongoose.Types.ObjectId(agency2Id),
            name: 'Agency Two',
            email: 'two@agency.com',
            agencyName: 'Agency Two Realty',
            agencySlug: 'agency-two',
          },
        ]),
      });

      const superListRes = await listDomainsHandler(
        new NextRequest(
          `http://localhost:3000/api/domains?agencyId=${agency2Id}&includeAgencies=true`,
        ),
      );
      expect(superListRes.status).toBe(200);
      expect(mockListDomains).toHaveBeenLastCalledWith(
        expect.objectContaining({ agencyId: agency2Id }),
      );
      const superListJson = await superListRes.json();
      expect(superListJson.data.agencies).toHaveLength(1);
    });

    it('returns 409 on duplicate hostname', async () => {
      // Duplicate hostname -> 409
      mockGetAuthenticatedContext.mockResolvedValueOnce({
        user: { _id: superAdminId },
        role: { slug: 'super_admin', permissions: ALL_CMS },
      });
      mockCreateDomain.mockRejectedValueOnce(
        new DomainServiceError('Hostname "portal.agency1.com" is already registered.', 409),
      );

      const dupRes = await createDomainHandler(
        new NextRequest('http://localhost:3000/api/domains', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            agencyId: agency2Id,
            hostname: 'portal.agency1.com',
          }),
        }),
      );
      expect(dupRes.status).toBe(409);
    });

    it('allows super_admin to delete a domain', async () => {
      // Super Admin can delete agency2's domain
      mockGetAuthenticatedContext.mockResolvedValueOnce({
        user: { _id: superAdminId },
        role: { slug: 'super_admin', permissions: ALL_CMS },
      });
      mockGetDomainById.mockResolvedValueOnce({
        id: domain2Id,
        agencyId: agency2Id,
        hostname: 'portal.agency2.com',
      });
      mockDeleteDomain.mockResolvedValueOnce({
        id: domain2Id,
        agencyId: agency2Id,
        hostname: 'portal.agency2.com',
      });

      const superDeleteRes = await deleteDomainHandler(
        new NextRequest(`http://localhost:3000/api/domains/${domain2Id}`, {
          method: 'DELETE',
        }),
        { params: Promise.resolve({ id: domain2Id }) },
      );
      expect(superDeleteRes!.status).toBe(200);
      expect(mockDeleteDomain).toHaveBeenCalledWith(domain2Id);
    });
  });

  describe('Public API Custom Domain Tenant Isolation & Platform Compatibility', () => {
    it('GET /api/public/properties locks tenant to custom domain and ignores ?adminId= and ?agency= overrides', async () => {
      mockResolveTenantByHostname.mockResolvedValueOnce({
        adminId: agency1Id,
        agencyName: 'Agency One',
        agencySlug: 'agency-one',
        hostname: 'portal.agency1.com',
        isPrimary: true,
        settings: {},
      });
      mockGetPublicProperties.mockResolvedValueOnce({
        properties: [{ propertyId: 'PROP-1', title: 'Agency 1 Condo' }],
        pagination: { total: 1, page: 1, limit: 12, pages: 1 },
      });

      const req = new NextRequest(
        `https://portal.agency1.com/api/public/properties?adminId=${agency2Id}&agency=agency-two`,
        {
          headers: {
            host: 'portal.agency1.com',
          },
        },
      );
      const res = await publicPropertiesHandler(req);
      expect(res.status).toBe(200);
      expect(mockResolveTenantByHostname).toHaveBeenCalledWith('portal.agency1.com');
      expect(mockGetPublicProperties).toHaveBeenCalledWith(
        expect.objectContaining({ adminId: agency1Id }),
      );
    });

    it('GET /api/public/properties rejects unknown/inactive custom domain with 404', async () => {
      mockResolveTenantByHostname.mockResolvedValueOnce(null);

      const req = new NextRequest('https://unknown.agency.com/api/public/properties', {
        headers: { host: 'unknown.agency.com' },
      });
      const res = await publicPropertiesHandler(req);
      expect(res.status).toBe(404);
      expect(mockGetPublicProperties).not.toHaveBeenCalled();
    });

    it('GET /api/public/properties supports ?agency= on platform host and rejects missing agency context with 400', async () => {
      mockResolveAdminByHostOrSlug.mockResolvedValueOnce({
        adminId: agency2Id,
        agencyName: 'Agency Two',
        agencySlug: 'agency-two',
      });
      mockGetPublicProperties.mockResolvedValueOnce({
        properties: [{ propertyId: 'PROP-2', title: 'Agency 2 Loft' }],
        pagination: { total: 1, page: 1, limit: 12, pages: 1 },
      });

      const platformReq = new NextRequest(
        'http://localhost:3000/api/public/properties?agency=agency-two',
        { headers: { host: 'localhost:3000' } },
      );
      const platformRes = await publicPropertiesHandler(platformReq);
      expect(platformRes.status).toBe(200);
      expect(mockResolveAdminByHostOrSlug).toHaveBeenCalledWith('agency-two');
      expect(mockGetPublicProperties).toHaveBeenCalledWith(
        expect.objectContaining({ adminId: agency2Id }),
      );

      // Missing adminId/agency on platform host -> 400
      const missingReq = new NextRequest('http://localhost:3000/api/public/properties', {
        headers: { host: 'localhost:3000' },
      });
      const missingRes = await publicPropertiesHandler(missingReq);
      expect(missingRes.status).toBe(400);
    });

    it('GET /api/public/properties/[slug] locks detail lookup to custom domain and prevents cross-agency access', async () => {
      mockResolveTenantByHostname.mockResolvedValueOnce({
        adminId: agency1Id,
        agencyName: 'Agency One',
        agencySlug: 'agency-one',
        hostname: 'portal.agency1.com',
        isPrimary: true,
        settings: {},
      });
      // Property belongs to agency2, so scoped lookup for agency1 returns null
      mockGetPublicPropertyBySlug.mockResolvedValueOnce(null);

      const req = new NextRequest(
        `https://portal.agency1.com/api/public/properties/agency2-villa?adminId=${agency2Id}`,
        { headers: { host: 'portal.agency1.com' } },
      );
      const res = await publicPropertyDetailHandler(req, {
        params: Promise.resolve({ slug: 'agency2-villa' }),
      });

      expect(res.status).toBe(404);
      expect(mockGetPublicPropertyBySlug).toHaveBeenCalledWith('agency2-villa', agency1Id);

      // Unknown custom domain -> 404
      mockResolveTenantByHostname.mockResolvedValueOnce(null);
      const unknownRes = await publicPropertyDetailHandler(
        new NextRequest('https://unknown.agency.com/api/public/properties/any-slug', {
          headers: { host: 'unknown.agency.com' },
        }),
        { params: Promise.resolve({ slug: 'any-slug' }) },
      );
      expect(unknownRes.status).toBe(404);
    });

    it('POST /api/public/inquiries locks lead ingestion adminId to custom domain and ignores body.adminId', async () => {
      mockResolveTenantByHostname.mockResolvedValueOnce({
        adminId: agency1Id,
        agencyName: 'Agency One',
        agencySlug: 'agency-one',
        hostname: 'portal.agency1.com',
        isPrimary: true,
        settings: {},
      });
      mockIngestWebsiteInquiry.mockResolvedValueOnce({
        leadId: 'LEAD-1',
        deduplicated: false,
      });

      const req = new NextRequest('https://portal.agency1.com/api/public/inquiries', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-host': 'portal.agency1.com',
        },
        body: JSON.stringify({
          adminId: agency2Id, // should be ignored on custom domain
          name: 'Visitor Name',
          phone: '+919876543210',
          inquiryType: 'Contact',
          message: 'Interested in property',
        }),
      });
      const res = await publicInquiriesHandler(req);
      expect(res.status).toBe(201);
      expect(mockIngestWebsiteInquiry).toHaveBeenCalledWith(
        expect.objectContaining({
          adminId: agency1Id,
          name: 'Visitor Name',
          phone: '+919876543210',
        }),
      );

      // Unknown custom domain -> 404
      mockResolveTenantByHostname.mockResolvedValueOnce(null);
      const unknownRes = await publicInquiriesHandler(
        new NextRequest('https://unknown.agency.com/api/public/inquiries', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            host: 'unknown.agency.com',
          },
          body: JSON.stringify({
            name: 'Visitor Name',
            phone: '+919876543210',
          }),
        }),
      );
      expect(unknownRes.status).toBe(404);
    });
  });
});
