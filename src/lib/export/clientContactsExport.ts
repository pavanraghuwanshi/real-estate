import {
  TabularExportFormat,
  TabularReportColumn,
  TabularReportMetaInput,
  createTabularReportExporters,
} from "./tabularReportExport";
import type { ClientContact } from "@/services/clientContactsService";

const CLIENT_CONTACT_COLUMNS: TabularReportColumn[] = [
  {
    label: "#",
    excelWidth: 6,
    pdfWidth: 26,
    pdfMaxChars: 4,
    includeInPdf: true,
  },
  {
    label: "Client Name",
    excelWidth: 26,
    pdfWidth: 130,
    pdfMaxChars: 26,
    includeInPdf: true,
  },
  {
    label: "Phone",
    excelWidth: 18,
    pdfWidth: 96,
    pdfMaxChars: 18,
    includeInPdf: true,
  },
  {
    label: "Email",
    excelWidth: 32,
    pdfWidth: 170,
    pdfMaxChars: 34,
    includeInPdf: true,
  },
  {
    label: "On WhatsApp",
    excelWidth: 13,
    pdfWidth: 62,
    pdfMaxChars: 4,
    includeInPdf: true,
  },
  {
    label: "Sources",
    excelWidth: 20,
    pdfWidth: 90,
    pdfMaxChars: 18,
    includeInPdf: true,
  },
  {
    label: "Enquiries",
    excelWidth: 11,
    pdfWidth: 54,
    pdfMaxChars: 6,
    includeInPdf: true,
  },
  {
    label: "First Enquiry",
    excelWidth: 15,
    pdfWidth: 72,
    pdfMaxChars: 12,
    includeInPdf: true,
  },
  {
    label: "Latest Enquiry",
    excelWidth: 15,
    pdfWidth: 72,
    pdfMaxChars: 12,
    includeInPdf: true,
  },
];

function formatDateCell(value?: string): string {
  if (!value) return "-";
  return new Date(value).toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

const exporters = createTabularReportExporters<ClientContact>({
  columns: CLIENT_CONTACT_COLUMNS,
  mapRows: (clients) =>
    clients.map((c, idx) => [
      idx + 1,
      c.name || "-",
      c.phone || "-",
      c.emails.join(", ") || "-",
      c.whatsapp ? "Yes" : "No",
      c.sources.join(", ") || "-",
      c.enquiries,
      formatDateCell(c.firstEnquiryAt),
      formatDateCell(c.lastEnquiryAt),
    ]),
  getMeta: (meta: TabularReportMetaInput = {}) => ({
    title: "Client Contacts Report",
    sheetName: "Clients",
    filePrefix: "client-contacts",
    totalLabel: "Total Clients",
    generatedBy: meta.generatedBy,
    filterSummary: meta.filterSummary,
  }),
});

export const buildClientContactsCsvBytes = exporters.buildCsvBytes;

export function exportClientContacts(
  format: TabularExportFormat,
  clients: ClientContact[],
  meta: TabularReportMetaInput = {},
) {
  exporters.exportByFormat(format, clients, meta);
}
