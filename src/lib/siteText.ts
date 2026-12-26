/**
 * Page wording for the Signature Showcase (3D Ready) template: every fixed
 * line the shared pages print on their own (header, footer, About, Contact,
 * custom-page blocks, forms…). Each line has a default (the original
 * wording) and can be changed in Website Management → Template Text
 * (Signature Showcase → "Page wording" groups). Stored in templateContent.
 *
 *  - empty  → the default wording
 *  - "-"    → the line is hidden (where hiding makes sense)
 *  - tokens → {company}, plus the ones named in a field's hint
 *
 * Other home templates always get the default wording.
 */

import type { TemplateTextGroup } from "@/lib/templateContent";
import type { SiteMenuItem } from "@/lib/siteContent";

import { PROJECT_DESIGN_TEXT_GROUPS } from "@/lib/siteTextProjectDesigns";
import { FORM_TEXT_GROUPS } from "@/lib/siteTextForms";

type Def = [key: string, label: string, defaultText: string, hint?: string, multiline?: boolean];

export type SiteTextGroupDef = { id: string; title: string; description?: string; fields: Def[] };

const BASE_GROUPS: SiteTextGroupDef[] = [
  {
    id: "pw_header",
    title: "Page wording · Header menu",
    description: "Standard menu (used when no custom menu is set in Header & Menu).",
    fields: [
      ["pw_nav_home", "Home", "Home"],
      ["pw_nav_buy", "Buy (dropdown)", "Buy"],
      ["pw_nav_buy_homes", "Buy → homes", "Homes for sale"],
      ["pw_nav_buy_projects", "Buy → projects", "New projects"],
      ["pw_nav_buy_commercial", "Buy → commercial", "Commercial for sale"],
      ["pw_nav_rent", "Rent (dropdown)", "Rent"],
      ["pw_nav_rent_homes", "Rent → homes", "Rental homes & villas"],
      ["pw_nav_rent_commercial", "Rent → commercial", "Commercial lease"],
      ["pw_nav_properties", "Properties", "Properties"],
      ["pw_nav_projects", "Projects", "Projects"],
      ["pw_nav_about", "About", "About"],
      ["pw_nav_reviews", "Reviews", "Reviews"],
      ["pw_nav_blog", "Blog", "Blog"],
      ["pw_m_all", "Phone menu: all properties", "All Properties"],
      ["pw_m_buy", "Phone menu: buy", "Buy Properties"],
      ["pw_m_rent", "Phone menu: rent", "Rent Properties"],
      ["pw_m_projects", "Phone menu: projects", "New Projects"],
      ["pw_m_commercial", "Phone menu: commercial", "Commercial Spaces"],
      ["pw_m_about", "Phone menu: about", "About Us"],
      ["pw_m_testimonials", "Phone menu: testimonials", "Testimonials"],
      ["pw_m_blog", "Phone menu: blog", "Blog"],
      ["pw_m_contact", "Phone menu: contact", "Contact"],
      ["pw_list_property", "List Property button", "List Property"],
      ["pw_free_badge", "“Free” badge on List Property", "Free", "Write - to hide."],
      ["pw_post_req", "Post Your Requirement button", "Post Your Requirement"],
      ["pw_contact_btn", "Contact button (computer)", "Talk to an expert"],
      ["pw_call_label", "Label above the phone number", "Call us now"],
      ["pw_contact_short", "Contact button on phones", "Contact"],
      ["pw_call_now", "Call button (when Contact page is hidden)", "Call now"],
      ["pw_m_call", "Phone menu call button", "Call {phone}", "{phone} is replaced with the office number."],
    ],
  },
  {
    id: "pw_footer",
    title: "Page wording · Footer",
    fields: [
      ["pw_f_explore", "Column heading: Explore", "Explore"],
      ["pw_f_home", "Explore → Home", "Home"],
      ["pw_f_sale", "Explore → for sale", "Properties for sale"],
      ["pw_f_rent", "Explore → lease / rent", "Property for long term lease/rent"],
      ["pw_f_projects", "Explore → projects", "New launches"],
      ["pw_f_commercial", "Explore → commercial", "Commercial spaces"],
      ["pw_f_company", "Column heading: Company", "Company"],
      ["pw_f_about", "Company → About", "About us"],
      ["pw_f_stories", "Company → stories", "Client stories"],
      ["pw_f_contact", "Company → contact", "Contact & office visit"],
      ["pw_f_privacy", "Bottom link: privacy policy", "Privacy Policy"],
      ["pw_f_terms", "Bottom link: terms", "Terms & Conditions"],
      ["pw_f_visit", "Column heading: contact details", "Visit or call"],
      ["pw_f_offices", "Offices heading", "Our offices"],
      ["pw_f_locations", "Offices count", "{n} locations", "{n} is replaced with the number of offices."],
      ["pw_f_all_addresses", "View all addresses link", "View all addresses"],
      ["pw_head_office", "Head office label", "Head Office"],
      ["pw_directions", "Directions link", "Directions"],
      ["pw_rera_no", "RERA number label", "RERA No."],
      ["pw_rights", "Default copyright", "© {year} {company}. All rights reserved.", "Used when Footer Section → copyright is empty. {year} = current year."],
    ],
  },
  {
    id: "pw_about",
    title: "Page wording · About page",
    fields: [
      ["pw_about_crumb", "Breadcrumb", "About us"],
      ["pw_about_eyebrow", "Banner label (when About Us label is empty)", "About {company}"],
      ["pw_about_title", "Banner heading (when About Us headline is empty)", "The people behind {company}"],
      ["pw_about_story_label", "Story label", "Our story"],
      ["pw_about_story_title", "Story heading", "About {company}"],
      ["pw_stat_years", "Number label 1 (years)", "Years of Excellence"],
      ["pw_stat_sold", "Number label 2 (properties)", "Properties Delivered"],
      ["pw_stat_clients", "Number label 3 (clients)", "Happy Families & Investors"],
      ["pw_stat_team", "Number label 4 (team)", "Advisory Specialists"],
      ["pw_about_visit", "Office card heading", "Visit our office"],
      ["pw_about_branches", "Branch offices heading", "Branch offices"],
      ["pw_about_browse", "Office card button 1", "Browse listings"],
      ["pw_about_contact", "Office card button 2", "Contact office"],
      ["pw_about_mission", "Mission heading (when About Us is empty)", "Our mission"],
      ["pw_about_vision", "Vision heading (when About Us is empty)", "Our vision"],
      ["pw_about_why_label", "Highlights label", "Why choose us"],
      ["pw_about_why_title", "Highlights heading", "Why buyers & investors trust {company}"],
      ["pw_about_values", "Values heading (when empty)", "What we stand for"],
      ["pw_about_founder", "Founder label (when empty)", "Meet the founder"],
      ["pw_about_members", "Affiliations heading (when empty)", "Members of"],
      ["pw_about_group", "Group label (when empty)", "The {company} Group"],
    ],
  },
  {
    id: "pw_contact",
    title: "Page wording · Contact page",
    fields: [
      ["pw_c_crumb", "Breadcrumb", "Contact"],
      ["pw_c_eyebrow", "Banner label", "We're here to help"],
      ["pw_c_title", "Banner heading (bold part)", "Let's talk about"],
      ["pw_c_title_light", "Banner heading (light part)", "your next home"],
      ["pw_c_subtitle", "Banner text", "Reach the {company} team by phone, WhatsApp, email — or send a message below.", undefined, true],
      ["pw_c_whatsapp", "WhatsApp button", "WhatsApp"],
      ["pw_c_card_head", "Info card: head office", "Head office"],
      ["pw_c_card_address", "Info card: address", "Office address"],
      ["pw_c_card_call", "Info card: phone", "Call us"],
      ["pw_c_card_email", "Info card: email", "Email"],
      ["pw_c_card_hours", "Info card: working hours", "Working hours"],
      ["pw_c_affiliated", "Affiliations label", "Affiliated with:"],
      ["pw_c_form_label", "Form label", "Send a message"],
      ["pw_c_form_title", "Form heading", "How can we help?"],
      ["pw_c_type_general", "Enquiry type 1", "General question"],
      ["pw_c_type_requirement", "Enquiry type 2", "I'm looking for a property"],
      ["pw_c_type_visit", "Enquiry type 3", "Book an office visit"],
      ["pw_c_type_callback", "Enquiry type 4", "Request a call back"],
      ["pw_c_looking", "“I'm looking to” question (when empty)", "I'm looking to"],
      ["pw_c_name", "Field: name", "Full name"],
      ["pw_c_name_ph", "Field: name example", "e.g. Rahul Sharma"],
      ["pw_c_mobile", "Field: mobile", "Mobile"],
      ["pw_c_mobile_ph", "Field: mobile example", "10-digit mobile"],
      ["pw_c_email", "Field: email", "Email"],
      ["pw_c_email_ph", "Field: email example", "you@example.com"],
      ["pw_c_datetime", "Field: date & time", "Preferred date & time"],
      ["pw_c_message", "Field: message", "Message"],
      ["pw_c_message_ph", "Field: message example", "Tell us a little about what you need..."],
      ["pw_c_message_req_ph", "Field: message example (looking for a property)", "e.g. 3 BHK in Bengaluru, budget ₹ 1.2 Cr, ready to move"],
      ["pw_c_privacy", "Note under the form", "Your details stay private. No spam.", "Write - to hide."],
      ["pw_c_send", "Send button", "Send message"],
      ["pw_c_sending", "Send button while sending", "Sending..."],
      ["pw_c_sent_title", "After sending: heading", "Message sent!"],
      ["pw_c_sent_text", "After sending: text", "Thanks for reaching out. Someone from {company} will get back to you shortly.", undefined, true],
      ["pw_c_sent_again", "After sending: button", "Send another message"],
      ["pw_c_required", "Warning: missing name / mobile", "Please provide your name and mobile number."],
      ["pw_c_offices_label", "Offices label", "Our presence"],
      ["pw_c_offices_title", "Offices heading", "Visit us at any of our offices"],
      ["pw_c_branch", "Branch name when empty", "Branch Office"],
    ],
  },
  {
    id: "pw_listings",
    title: "Page wording · Properties page",
    description: "The property list page (Buy → Homes for sale, Rent, Properties…). The heading changes with the filter.",
    fields: [
      ["pw_l_crumb", "Breadcrumb", "Properties"],
      ["pw_l_eyebrow", "Banner label", "{company} listings", "Write - to hide."],
      ["pw_l_title_sale", "Banner heading: for sale", "Homes for sale"],
      ["pw_l_title_rent", "Banner heading: for rent", "Properties for rent"],
      ["pw_l_title_lease", "Banner heading: for lease", "Spaces for lease"],
      ["pw_l_title_all", "Banner heading: all properties", "Find your perfect property"],
      ["pw_l_subtitle", "Banner text", "Explore residential homes, commercial spaces and plots — filter by city, type and budget.", "Write - to hide.", true],
      // per menu page (Buy → Homes, Rent → Commercial lease…): empty = the line above / the general one
      ["pw_l_sub_sale", "Banner text: for sale", "", "Empty = same as Banner text. Write - to hide.", true],
      ["pw_l_sub_rent", "Banner text: for rent", "", "Empty = same as Banner text. Write - to hide.", true],
      ["pw_l_title_com_sale", "Banner heading: commercial for sale", "", "Empty = same as Banner heading: for sale."],
      ["pw_l_sub_com_sale", "Banner text: commercial for sale", "", "Empty = same as Banner text: for sale. Write - to hide.", true],
      ["pw_l_title_com_lease", "Banner heading: commercial lease", "", "Empty = same as Banner heading: for lease."],
      ["pw_l_sub_com_lease", "Banner text: commercial lease", "", "Empty = same as Banner text. Write - to hide.", true],
      ["pw_l_stat_total", "Banner number label 1", "Properties available"],
      ["pw_l_stat_cities", "Banner number label 2", "Cities & localities"],
      ["pw_l_empty_title", "No results: heading", "No properties match your filters"],
      ["pw_l_empty_text", "No results: text", "Try a different city, type or transaction filter."],
      ["pw_l_reset", "No results: button", "Reset all filters"],
    ],
  },
  {
    id: "pw_home_more",
    title: "Home · Buttons & labels in the extra sections",
    description: "Small buttons and labels of the Services, Brands, Presence and About sections on the home page.",
    fields: [
      ["pw_h_learn_more", "Services card link", "Learn more"],
      ["pw_h_visit_site", "Brand card link", "Visit website"],
      ["pw_h_view_location", "Presence card link", "View location"],
      ["pw_h_about_more", "About section button", "Read more about us"],
      ["pw_h_about_eyebrow", "About section label (when About label is empty)", "About {company}"],
      ["pw_h_about_eyebrow_plain", "About section label (no company name)", "About us"],
      ["pw_h_stat_years", "About section number label 1", "Years of experience"],
      ["pw_h_stat_sold", "About section number label 2", "Properties delivered"],
      ["pw_h_stat_clients", "About section number label 3", "Happy clients"],
      ["pw_h_stat_team", "About section number label 4", "Team members"],
      ["pw_h_explore_project", "New projects card button", "Explore Project"],
    ],
  },
  {
    id: "pw_projects_page",
    title: "Page wording · Projects page",
    fields: [
      ["pw_pp_crumb", "Breadcrumb", "Projects"],
      ["pw_pp_eyebrow", "Banner label", "New launches & developments", "Write - to hide."],
      ["pw_pp_title", "Banner heading (bold part)", "Discover"],
      ["pw_pp_title_light", "Banner heading (light part)", "new"],
      ["pw_pp_title_end", "Banner heading (last part)", "projects"],
      ["pw_pp_subtitle", "Banner text", "Upcoming and ready-to-move developments curated by {company}.", "Write - to hide.", true],
      ["pw_pp_subtitle_plain", "Banner text (no company name)", "Upcoming and ready-to-move developments from trusted builders.", undefined, true],
      ["pw_pp_stat_projects", "Banner number label 1", "Active projects"],
      ["pw_pp_stat_cities", "Banner number label 2", "Cities"],
      ["pw_pp_browse", "Banner button", "Browse resale & rentals", "Write - to hide."],
      ["pw_pp_type_all", "Filter: all", "All projects"],
      ["pw_pp_type_res", "Filter: residential", "Residential", "Write - to hide."],
      ["pw_pp_type_com", "Filter: commercial", "Commercial", "Write - to hide."],
      ["pw_pp_type_mixed", "Filter: mixed-use", "Mixed-use", "Write - to hide."],
      ["pw_pp_type_plot", "Filter: plotted", "Plotted", "Write - to hide."],
      ["pw_pp_type_ind", "Filter: industrial", "Industrial", "Write - to hide."],
      ["pw_pp_type_ware", "Filter: warehousing", "Warehousing", "Write - to hide."],
      ["pw_pp_type_inv", "Filter: investment", "Investment", "Write - to hide."],
      ["pw_pp_search", "Search box", "Search project, developer or location"],
      ["pw_pp_f_city", "Filter: all cities", "All cities"],
      ["pw_pp_f_locality", "Filter: all locations", "All locations"],
      ["pw_pp_f_budget", "Filter: any budget", "Any budget"],
      ["pw_pp_f_config", "Filter: any configuration", "Any configuration"],
      ["pw_pp_f_status", "Filter: any status", "Any status"],
      ["pw_pp_f_clear", "Filter: clear button", "Clear filters"],
      ["pw_pp_count", "Number of results", "{n} projects"],
      ["pw_pp_count_one", "Number of results: one", "1 project"],
      ["pw_pp_prev", "Page button: previous", "Previous"],
      ["pw_pp_next", "Page button: next", "Next"],
      ["pw_pp_page", "Page number", "Page {page} of {pages}"],
      ["pw_pp_empty_title", "No projects: heading", "No projects match your search"],
      ["pw_pp_empty_text", "No projects: text", "See all developments or browse individual properties."],
      ["pw_pp_empty_btn", "No projects: button", "Show all projects"],
      ["pw_pp_videos", "Videos heading", "Project walkthroughs"],
    ],
  },
  {
    id: "pw_reviews",
    title: "Page wording · Reviews (client stories) page",
    fields: [
      ["pw_r_crumb", "Breadcrumb", "Client stories"],
      ["pw_r_eyebrow", "Banner label", "Success stories", "Write - to hide."],
      ["pw_r_title", "Banner heading (bold part)", "Stories from"],
      ["pw_r_title_light", "Banner heading (light part)", "happy homeowners"],
      ["pw_r_subtitle", "Banner text", "Real experiences from buyers, investors and partners who worked with {company}.", "Write - to hide.", true],
      ["pw_r_stat_stories", "Banner number label 1", "Client stories"],
      ["pw_r_stat_videos", "Banner number label 2", "Video reviews"],
      ["pw_r_tab_all", "Tab: all", "All stories ({n})", "{n} is the number of stories."],
      ["pw_r_tab_video", "Tab: videos", "Video stories"],
      ["pw_r_tab_written", "Tab: written", "Written reviews"],
      ["pw_r_badge_video", "Badge: video (not YouTube / Instagram)", "Video"],
      ["pw_r_verified", "Badge / name when not given", "Verified Client"],
      ["pw_r_watch", "Popup: watch button", "Watch {platform}", "{platform} is YouTube, Instagram…"],
      ["pw_r_open", "Popup: open original", "Open Original {platform}"],
      ["pw_r_empty_title", "No stories: heading", "Client Stories Coming Soon"],
      ["pw_r_empty_text", "No stories: text", "{company} is curating verified homeowner walkthroughs and client reviews. Explore our active properties or connect with our advisory team directly.", undefined, true],
      ["pw_r_empty_btn1", "No stories: button 1", "Explore Properties"],
      ["pw_r_empty_btn2", "No stories: button 2", "Contact Advisory"],
    ],
  },
  {
    id: "pw_videos",
    title: "Page wording · Video & social posts box",
    description: "The video box on property, project and home pages. Each page's heading is set in its own group.",
    fields: [
      ["pw_v_eyebrow", "Label above the heading", "Video & Social Showcase", "Write - to hide."],
      ["pw_v_heading", "Heading when a page gives none", "Property Walkthroughs & Social Highlights"],
      ["pw_v_view_post", "View post link", "View Post →"],
      ["pw_v_channel", "YouTube channel button", "Visit YouTube Channel"],
    ],
  },
  {
    id: "pw_filter",
    title: "Page wording · Property search bar",
    description: "The search box on the Properties page (and the home page of other templates).",
    fields: [
      ["pw_fl_tab_all", "Tab: all", "All Properties"],
      ["pw_fl_tab_sale", "Tab: sale", "For Sale"],
      ["pw_fl_tab_rent", "Tab: rent", "For Rent"],
      ["pw_fl_tab_lease", "Tab: lease", "For Lease", "Write - to hide."],
      ["pw_fl_projects", "New projects button", "New projects", "Write - to hide."],
      ["pw_fl_keyword", "Field: keyword", "Keyword"],
      ["pw_fl_keyword_ph", "Field: keyword example", "Title, locality, landmark"],
      ["pw_fl_city", "Field: city", "City"],
      ["pw_fl_city_all", "City: all", "All cities"],
      ["pw_fl_category", "Field: category", "Category"],
      ["pw_fl_cat_all", "Category: all", "All types"],
      ["pw_fl_cat_res", "Category: residential", "Residential"],
      ["pw_fl_cat_com", "Category: commercial", "Commercial"],
      ["pw_fl_cat_plot", "Category: plot", "Plot / Land"],
      ["pw_fl_bedrooms", "Field: bedrooms", "Bedrooms"],
      ["pw_fl_bed_any", "Bedrooms: any", "Any"],
      ["pw_fl_bed_n", "Bedrooms: 1-3", "{n} BHK", "{n} is 1, 2 or 3."],
      ["pw_fl_bed_4", "Bedrooms: 4 and more", "4+ BHK"],
      ["pw_fl_sort", "Field: sort", "Sort by"],
      ["pw_fl_sort_featured", "Sort: featured", "Featured"],
      ["pw_fl_sort_low", "Sort: price low to high", "Price: low to high"],
      ["pw_fl_sort_high", "Sort: price high to low", "Price: high to low"],
      ["pw_fl_sort_new", "Sort: newest", "Newest"],
      ["pw_fl_search", "Search button", "Search"],
      ["pw_fl_reset", "Reset button tooltip", "Reset filters"],
    ],
  },
  {
    id: "pw_card",
    title: "Page wording · Property cards",
    description: "Every property card on the site (home, Properties page, custom pages).",
    fields: [
      ["pw_tx_for", "Sale / rent badge", "For {type}", "{type} is Sale, Rent or Lease."],
      ["pw_card_verified", "Verified badge on the photo", "Verified", "Write - to hide."],
      ["pw_bhk", "Bedrooms", "{n} BHK", "{n} is the number of bedrooms."],
      ["pw_baths", "Bathrooms", "{n} Baths", "{n} is the number of bathrooms."],
      ["pw_card_area_na", "Area when not given", "On Request"],
      ["pw_card_agency", "Agency name when not given", "Verified agency"],
      ["pw_card_enquire", "Enquire button", "Enquire"],
    ],
  },
  {
    id: "pw_property",
    title: "Page wording · Property details page",
    fields: [
      ["pw_p_back", "Back button", "Back"],
      ["pw_p_id", "Property ID badge", "ID: {id}", "{id} is the property ID."],
      ["pw_p_verified", "Verified badge", "Verified listing", "Write - to hide."],
      ["pw_p_rent_label", "Price label (rent)", "Monthly rent"],
      ["pw_p_price_label", "Price label (sale)", "Asking price"],
      ["pw_p_negotiable", "Negotiable badge", "Negotiable"],
      ["pw_p_featured", "Photo badge (featured property)", "Featured"],
      ["pw_p_photos", "Photos button (computer)", "View all photos"],
      ["pw_p_photos_short", "Photos button (phone)", "Photos"],
      ["pw_p_overview", "Overview heading", "Property overview"],
      ["pw_s_area", "Overview: carpet area", "Carpet Area"],
      ["pw_s_bedrooms", "Overview: bedrooms", "Bedrooms"],
      ["pw_s_bathrooms", "Overview: bathrooms", "Bathrooms"],
      ["pw_s_balconies", "Overview: balconies", "Balconies"],
      ["pw_s_furnishing", "Overview: furnishing", "Furnishing"],
      ["pw_s_facing", "Overview: facing", "Facing"],
      ["pw_s_facing_value", "Overview: facing value", "{facing} Facing", "{facing} is East, West…"],
      ["pw_s_floor", "Overview: floor", "Floor Elevation"],
      ["pw_s_floor_of", "Overview: floor value", "{floor} of {total} Floors"],
      ["pw_s_floor_only", "Overview: floor value (no total)", "Floor {floor}"],
      ["pw_s_type", "Overview: type", "Typology"],
      ["pw_s_office", "Overview: office number", "Office Number", "Write - to hide."],
      ["pw_p_about", "Description heading", "About this space"],
      ["pw_p_amenities", "Amenities heading", "Amenities"],
      ["pw_p_amenities_text", "Amenities text", "Facilities available in and around this property.", "Write - to hide."],
      ["pw_p_videos", "Videos heading", "Video walkthroughs"],
      ["pw_p_call", "Call button", "Call"],
      ["pw_p_whatsapp", "WhatsApp button", "WhatsApp"],
      ["pw_p_whatsapp_msg", "WhatsApp message", "Hi, I'm interested in {title} ({id})", "{title} and {id} are the property's name and ID."],
      ["pw_p_plans_label", "Floor plans label", "Floor plans"],
      ["pw_p_plans_title", "Floor plans heading", "Explore the layout"],
      ["pw_fp_label", "Plan box label", "Floor plan"],
      ["pw_fp_title", "Plan box heading", "Layout & unit details"],
      ["pw_fp_unit", "Plan name when not given", "Unit layout"],
      ["pw_fp_type", "Plan box: property type", "Property type"],
      ["pw_fp_overview", "Plan box: overview heading", "Overview"],
      ["pw_fp_features", "Plan box: amenities heading", "Features & amenities"],
      ["pw_fp_fullscreen", "Plan box: full screen button", "Full screen"],
      ["pw_fp_plan", "Plan box: thumbnail label", "Plan"],
      ["pw_fp_none", "Plan box: no plan uploaded", "No floor plan uploaded yet"],
    ],
  },
  {
    id: "pw_enquiry",
    title: "Page wording · Property enquiry forms",
    description: "The form on the property details page and the popup that opens from a card's Enquire button.",
    fields: [
      ["pw_pf_title", "Details page form: heading", "Enquire about this property"],
      ["pw_pf_subtitle", "Details page form: text", "Usually responds within a few hours", "Write - to hide."],
      ["pw_pf_intent1", "Quick choice 1", "Book a site visit", "Write - to hide."],
      ["pw_pf_intent1_msg", "Quick choice 1: message", "I would like to schedule a site visit."],
      ["pw_pf_intent2", "Quick choice 2", "Price details", "Write - to hide."],
      ["pw_pf_intent2_msg", "Quick choice 2: message", "Please share the final price and payment plan."],
      ["pw_pf_intent3", "Quick choice 3", "Request call back", "Write - to hide."],
      ["pw_pf_intent3_msg", "Quick choice 3: message", "Please call me back at your earliest convenience."],
      ["pw_pm_eyebrow", "Popup: label above the property name", "Enquire about"],
      ["pw_pf_name", "Field: name", "Full name"],
      ["pw_pf_name_ph", "Field: name example", "e.g. Rahul Sharma"],
      ["pw_pf_mobile", "Field: mobile", "Mobile"],
      ["pw_pf_mobile_ph", "Details page: mobile example", "10-digit mobile"],
      ["pw_pm_mobile_ph", "Popup: mobile example", "10-digit number"],
      ["pw_pf_email", "Field: email", "Email"],
      ["pw_pf_email_ph", "Details page: email example", "you@example.com"],
      ["pw_pm_email_ph", "Popup: email example", "you@mail.com"],
      ["pw_pf_message", "Field: message", "Message"],
      ["pw_pf_message_ph", "Details page: message example", "I am interested in scheduling a site visit this weekend..."],
      ["pw_pm_message_ph", "Popup: message example", "I'd like to schedule a site visit and know the final price..."],
      ["pw_pf_send", "Send button", "Send enquiry"],
      ["pw_pf_send_brochure", "Send button (property has a brochure)", "Send & get brochure"],
      ["pw_pf_sending", "Send button while sending", "Sending..."],
      ["pw_pm_cancel", "Popup: cancel button", "Cancel"],
      ["pw_pf_privacy", "Details page: note under the form", "No spam. Your details go only to the listing agent.", "Write - to hide."],
      ["pw_pm_privacy", "Popup: note under the form", "Your details are shared only with the listing agent.", "Write - to hide."],
      ["pw_pf_required_title", "Missing name / mobile: heading", "Required Fields"],
      ["pw_pf_required", "Missing name / mobile: text", "Please provide your Full Name and Mobile Number."],
      ["pw_pf_ok_title", "Details page: sent heading", "Site Visit Request Sent"],
      ["pw_pf_ok_text", "Details page: sent text", "Your enquiry for \"{title}\" has been scheduled with the listing desk.", "{title} is the property name.", true],
      ["pw_pm_ok_title", "Popup: sent heading", "Enquiry Dispatched"],
      ["pw_pm_ok_property", "Popup sent: property label", "Property:"],
      ["pw_pm_ok_visitor", "Popup sent: name label", "Visitor:"],
      ["pw_pm_ok_contact", "Popup sent: mobile label", "Contact:"],
      ["pw_pm_ok_text", "Popup: sent text", "The designated agency representative has been notified via CRM lead routing.", "Write - to hide.", true],
      ["pw_pf_brochure_btn", "Sent: brochure button", "Download Property Brochure"],
      ["pw_pf_unlocked", "Brochure unlocked note", "Brochure unlocked!"],
      ["pw_pf_download", "Brochure download button", "Download"],
      ["pw_pf_err_title", "Not sent: heading", "Submission Error"],
      ["pw_pf_err_text", "Not sent: text", "Failed to submit enquiry"],
      ["pw_jf_err_text", "Project forms: not sent text", "Failed to submit project enquiry"],
    ],
  },
  {
    id: "pw_pcard",
    title: "Page wording · Project cards",
    fields: [
      ["pw_pc_status", "Status badge when not given", "New launch"],
      ["pw_pc_rera", "RERA badge", "RERA", "Write - to hide."],
      ["pw_pc_units", "Units", "{n} units"],
      ["pw_pc_sqft", "Area", "{n} sq.ft"],
      ["pw_pc_from", "Price", "From {price}"],
      ["pw_pc_view", "View button", "View details"],
      ["pw_pc_price_na", "Price when not given", "Price on request"],
    ],
  },
  {
    id: "pw_project",
    title: "Page wording · Project details page (Classic design)",
    description: "Agency name when empty and the Enquire button come from Property cards; form fields from Property enquiry forms.",
    fields: [
      ["pw_j_back", "Back button", "All Projects"],
      ["pw_j_by", "Label above the name", "{type} • By {developer}"],
      ["pw_j_price", "Price box label", "Starting Investment"],
      ["pw_j_price_na", "Price when not given", "Price on Request"],
      ["pw_j_sqft", "Area value", "{n} Sq.Ft"],
      ["pw_j_area_desc", "Area description label", "Area Description"],
      ["pw_j_dev_type", "Type box label", "Development Type"],
      ["pw_j_inventory", "Units box label", "Inventory Scale"],
      ["pw_j_units", "Units value", "{n} Units"],
      ["pw_j_curated", "Units when not given (banner)", "Curated"],
      ["pw_j_visit_btn", "Banner button 1", "Book a Free Site Visit"],
      ["pw_j_brochure", "Banner button 2", "Download Brochure"],
      ["pw_j_nav_overview", "Quick links: overview", "Overview"],
      ["pw_j_nav_amenities", "Quick links: amenities", "Amenities"],
      ["pw_j_nav_gallery", "Quick links: gallery", "Explore & Plans"],
      ["pw_j_nav_visit", "Quick links: site visit", "Book site visit"],
      ["pw_j_about_label", "About label", "About The Project"],
      ["pw_j_about_title", "About heading", "Crafted for Modern Living & Lasting Value"],
      ["pw_j_developer", "Card: developer", "Developer"],
      ["pw_j_total", "Card: units", "Total Inventory"],
      ["pw_j_master_layout", "Card: units when not given", "Master Layout"],
      ["pw_j_rera", "Card: RERA", "RERA Compliance"],
      ["pw_j_rera_na", "Card: RERA when not given", "Verified Title"],
      ["pw_j_amen_label", "Amenities label", "Lifestyle Amenities"],
      ["pw_j_amen_title", "Amenities heading", "Clubhouse, Sports & Civic Amenities"],
      ["pw_j_am_kids", "Amenity text: play area", "Safe, dedicated recreational zone for kids"],
      ["pw_j_am_parking", "Amenity text: parking", "Dedicated covered & visitor parking bays"],
      ["pw_j_am_security", "Amenity text: security", "24/7 gated surveillance & intercom access"],
      ["pw_j_am_pool", "Amenity text: pool", "Resort-style leisure pool & deck area"],
      ["pw_j_am_gym", "Amenity text: gym", "Modern fitness studio & wellness space"],
      ["pw_j_am_garden", "Amenity text: garden", "Lush landscaped greens & walking trails"],
      ["pw_j_am_power", "Amenity text: power backup", "Uninterrupted power backup for common areas"],
      ["pw_j_am_water", "Amenity text: water", "24/7 water supply & rainwater harvesting"],
      ["pw_j_am_lift", "Amenity text: lift", "High-speed passenger & service elevators"],
      ["pw_j_am_sports", "Amenity text: sports", "Dedicated indoor & outdoor sports courts"],
      ["pw_j_am_other", "Amenity text: any other", "Thoughtfully curated resident lifestyle facility"],
      ["pw_j_visual_label", "Features label", "Visual Experience"],
      ["pw_j_visual_title", "Features heading", "Explore {name}", "{name} is the project name."],
      ["pw_j_feature", "Feature name when not given", "Project Feature {n}"],
      ["pw_j_plan_label", "Master plan label", "Master Plan & Blueprints"],
      ["pw_j_plan_title", "Master plan heading", "Sanctioned Site Layout & Phasing Plans"],
      ["pw_mp_label", "Plan box label", "03 — Development Blueprint"],
      ["pw_mp_title", "Plan box heading", "Master Plan & Phasing Blueprints"],
      ["pw_mp_master", "Plan tab: master", "Master Layout"],
      ["pw_mp_phase", "Plan tab: phase", "Phase {n}"],
      ["pw_mp_stamp", "Plan stamp", "Sanction Plan Blueprint", "Write - to hide."],
      ["pw_mp_rera", "Plan RERA label", "MahaRERA Registration:"],
      ["pw_mp_rera_na", "Plan RERA when not given", "Approved Project Blueprint"],
      ["pw_j_videos", "Videos heading", "Audio Visuals & Project Walkthroughs"],
      ["pw_j_trust_label", "Trust band label", "Trust & Authority"],
      ["pw_j_trust_title", "Trust band heading", "The {developer} Advantage"],
      ["pw_j_trust_text", "Trust band text", "Verified documentation, transparent milestone billing, and dedicated site-visit assistance by {company}.", undefined, true],
      ["pw_j_rera_no", "Trust band RERA", "RERA Registration No: {rera}"],
      ["pw_j_contact_label", "Contact label", "Get In Touch"],
      ["pw_j_contact_title", "Contact heading", "Schedule Your Site Visit Today"],
      ["pw_j_contact_text", "Contact text", "Connect directly with our project specialists for floor plans, unit availability, pricing sheets, and guided site tours.", "Write - to hide.", true],
      ["pw_j_call", "Contact: call label", "Call Us Directly"],
      ["pw_j_wa", "Contact: WhatsApp label", "WhatsApp Us"],
      ["pw_j_wa_sub", "Contact: WhatsApp text", "Quick response guaranteed"],
      ["pw_j_ref", "Contact: project label", "Project Reference"],
    ],
  },
  {
    id: "pw_penquiry",
    title: "Page wording · Project enquiry forms",
    description: "Field names, buttons and warnings are shared with Property enquiry forms.",
    fields: [
      ["pw_jf_title", "Details page form: heading", "Enquire about this project"],
      ["pw_jf_intent2", "Quick choice 2", "Price & floor plans", "Write - to hide."],
      ["pw_jf_intent2_msg", "Quick choice 2: message", "Please share pricing, available units and floor plans."],
      ["pw_jm_code_na", "Popup: project code when not given", "New project"],
      ["pw_jm_message_ph", "Popup: message example", "I'd like to know about available units, pricing and a site visit..."],
      ["pw_jf_ok_title", "Details page: sent heading", "Dossier Request Received"],
      ["pw_jf_ok_text", "Details page: sent text", "Your enquiry for \"{title}\" has been registered with the developer desk.", "{title} is the project name.", true],
      ["pw_jm_ok_title", "Popup: sent heading", "Project Enquiry Dispatched"],
      ["pw_jm_ok_project", "Popup sent: project label", "Development:"],
      ["pw_jm_ok_text", "Popup: sent text", "The master planning sales desk has been linked via CRM.", "Write - to hide.", true],
      ["pw_jf_brochure_btn", "Sent: brochure button", "Download Project Brochure"],
    ],
  },
  {
    id: "pw_dock",
    title: "Page wording · Floating contact buttons",
    description: "The WhatsApp and Contact us buttons at the bottom right of every page and their form. The greeting bubble text is in Suggestion Pop-up.",
    fields: [
      ["pw_d_wa", "WhatsApp button", "WhatsApp"],
      ["pw_d_wa_sub", "WhatsApp button: small text", "Chat with us", "Write - to hide."],
      ["pw_d_wa_msg", "WhatsApp message", "Hi {company}, I'm looking for a property. Can you help me?"],
      ["pw_d_contact", "Contact button", "Contact us"],
      ["pw_d_contact_sub", "Contact button: small text", "We're online", "Write - to hide."],
      ["pw_d_close", "Close button", "Close"],
      ["pw_d_title", "Form heading", "Contact {company}"],
      ["pw_d_text", "Form text", "Leave your details and we'll get back to you shortly.", "Write - to hide."],
      ["pw_d_message_ph", "Field: message example", "What are you looking for?"],
      ["pw_d_callback", "Call back tick box", "Please call me back"],
      ["pw_d_send", "Send button", "Send message"],
      ["pw_d_wa_instead", "WhatsApp link under the form", "Chat on WhatsApp instead", "Write - to hide."],
      ["pw_d_required", "Missing name / mobile", "Please enter your name and mobile number."],
      ["pw_d_error", "Not sent", "Failed to send your message"],
      ["pw_d_sent_title", "Sent: heading", "Message sent!"],
      ["pw_d_sent_text", "Sent: text", "Thank you. Our team will contact you soon."],
    ],
  },
  {
    id: "pw_latest",
    title: "Home · Latest properties (Sale / Rent)",
    description: "Tabs and buttons. The heading and how many to show are in the Latest Properties tab.",
    fields: [
      ["pw_latest_all", "Latest Properties tab: all", "All"],
      ["pw_latest_sale", "Latest Properties tab: sale", "For Sale"],
      ["pw_latest_rent", "Latest Properties tab: rent", "For Rent"],
      ["pw_latest_view_all", "Latest Properties button (All)", "View all latest properties"],
      ["pw_latest_view_sale", "Latest Properties button (Sale)", "View all properties for sale"],
      ["pw_latest_view_rent", "Latest Properties button (Rent)", "View all rentals"],
    ],
  },
  {
    id: "pw_projects",
    title: "Home · New projects (more)",
    fields: [
      ["pw_price_from", "Project price", "From {price}", "{price} is replaced with the starting price."],
      ["pw_project_type", "Project label when it has no type", "Featured Development"],
      [
        "pw_project_desc",
        "Project text when it has no description",
        "Discover {name} by {developer}{city}. Explore floor plans, amenities, and pricing details.",
        "{name}, {developer} and {city} (“ in Nagpur”) are filled in.",
        true,
      ],
    ],
  },
  {
    id: "pw_register",
    title: "Home · Free listing banner",
    description: "Heading, text and button are in the Home Extras tab.",
    fields: [
      ["pw_reg_badge", "Free listing banner: badge", "100% Free Listing", "Write - to hide."],
      ["pw_reg_point1", "Free listing banner: point 1", "Takes 2 minutes", "Write - to hide."],
      ["pw_reg_point2", "Free listing banner: point 2", "Verified buyers & tenants", "Write - to hide."],
      ["pw_reg_point3", "Free listing banner: point 3", "No hidden charges", "Write - to hide."],
      ["pw_reg_note", "Free listing banner: note under button", "Sell or rent out — residential, commercial or land", "Write - to hide."],
    ],
  },
  {
    id: "pw_pages",
    title: "Page wording · Custom pages & forms",
    fields: [
      ["pw_crumb_home", "Breadcrumb: home", "Home"],
      ["pw_card_more", "Card button (when its text is empty)", "Learn more"],
      ["pw_view_all", "Listings “View all” (when empty)", "View all"],
      ["pw_form_name", "Form field: name", "Name"],
      ["pw_form_name_ph", "Form field: name example", "Your full name"],
      ["pw_form_phone", "Form field: phone", "Phone"],
      ["pw_form_phone_ph", "Form field: phone example", "10-digit number"],
      ["pw_form_email", "Form field: email", "Email"],
      ["pw_form_email_ph", "Form field: email example", "you@mail.com"],
      ["pw_form_select", "Choice list: empty option", "Select…"],
      ["pw_form_send", "Send button (when empty)", "Send enquiry"],
      ["pw_form_sending", "Send button while sending", "Sending…"],
      ["pw_form_required", "Warning: missing name / phone", "Please enter your name and phone number."],
      ["pw_form_ok_title", "Sent: heading", "Enquiry sent"],
      ["pw_form_ok_text", "Sent: text", "Thank you! Our team will contact you shortly."],
      ["pw_form_err_title", "Not sent: heading", "Not sent"],
      ["pw_form_err_text", "Not sent: text", "Please try again."],
    ],
  },
  {
    id: "pw_blog",
    title: "Page wording · Blog",
    description: "Labels on the Blog page and articles. The page heading and picture are set in the Blog tab.",
    fields: [
      ["pw_blog_crumb", "Breadcrumb / page name", "Blog"],
      ["pw_blog_all", "Filter: all posts", "All articles"],
      ["pw_blog_featured", "Featured article label", "Featured article"],
      ["pw_blog_read_more", "Read more button", "Read more"],
      ["pw_blog_read_time", "Reading time", "{n} min read", "{n} is replaced with the minutes."],
      ["pw_blog_empty", "No posts yet", "New articles are coming soon. Please check back later."],
      ["pw_blog_back", "Back to the blog link", "Back to blog"],
      ["pw_blog_related", "More articles heading", "More articles"],
      ["pw_blog_share", "Share label", "Share"],
      ["pw_blog_cta_title", "Box after an article: heading", "Looking for the right property?"],
      ["pw_blog_cta_text", "Box after an article: text", "Talk to our team for verified listings and honest advice."],
      ["pw_blog_cta_button", "Box after an article: button", "Contact us"],
    ],
  },
];

const GROUPS: SiteTextGroupDef[] = [...BASE_GROUPS, ...FORM_TEXT_GROUPS, ...PROJECT_DESIGN_TEXT_GROUPS];

export const SITE_TEXT_DEFAULTS: Record<string, string> = Object.fromEntries(
  GROUPS.flatMap((g) => g.fields.map(([key, , def]) => [key, def])),
);

/** Template Text groups (Signature Showcase only); defaults shown as examples. */
export const SITE_TEXT_GROUPS: TemplateTextGroup[] = GROUPS.map((g) => ({
  id: g.id,
  title: g.title,
  description: g.description,
  fields: g.fields.map(([key, label, def, hint, multiline]) => ({
    key,
    label,
    multiline,
    defaultText: def,
    hint: [def ? `Default: ${def}` : "", hint].filter(Boolean).join(" · "),
  })),
}));

/**
 * Menu names (header): editable from Website Management → Navbar Control, so
 * they apply whichever home template is live. All other page wording is
 * Signature Showcase only.
 */
export const NAV_TEXT_KEYS: ReadonlySet<string> = new Set(
  (GROUPS.find((g) => g.id === "pw_header")?.fields || []).map(([key]) => key),
);

export type SiteText = (key: string, vars?: Record<string, string | number>) => string;

/**
 * Lines that are empty by default and then read another line: a page-specific
 * heading (e.g. "commercial for sale") shows the general one until written.
 */
export const SITE_TEXT_FALLBACK: Record<string, string> = {
  pw_l_sub_sale: "pw_l_subtitle",
  pw_l_sub_rent: "pw_l_subtitle",
  pw_l_title_com_sale: "pw_l_title_sale",
  pw_l_sub_com_sale: "pw_l_sub_sale",
  pw_l_title_com_lease: "pw_l_title_lease",
  pw_l_sub_com_lease: "pw_l_subtitle",
};

function fill(text: string, vars: Record<string, string | number>) {
  // a value passed but empty (e.g. no developer name) prints nothing, like the old text did
  return text.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name] ?? "") : m)).trim();
}

/**
 * Page wording lookup: the agency's text (Signature Showcase only) or the
 * default. "-" hides the line (returns "").
 */
export function getSiteText(settings: any, baseVars: Record<string, string | number> = {}): SiteText {
  const t = settings?.homeTemplate;
  const signature = !t || t === "template2";
  const all = settings?.templateContent || {};
  const company = settings?.branding?.companyName?.trim() || "";
  const lookup: SiteText = (key, vars) => {
    const own = signature || NAV_TEXT_KEYS.has(key) ? all[key] : undefined;
    const raw = typeof own === "string" ? own.trim() : "";
    if (raw === "-") return "";
    if (!raw && SITE_TEXT_FALLBACK[key]) return lookup(SITE_TEXT_FALLBACK[key], vars);
    const text = raw || SITE_TEXT_DEFAULTS[key] || "";
    return fill(text, { company, year: new Date().getFullYear(), ...baseVars, ...vars });
  };
  return lookup;
}

/**
 * The standard header menu (what the Signature Showcase header shows when no
 * custom menu is saved), as editable menu rows: same order, current names and
 * Navbar Control switches. Used by the customizer's "Start from the standard
 * menu" button so the admin edits the default instead of starting empty.
 */
export function standardSiteMenu(settings: any): SiteMenuItem[] {
  const w = getSiteText(settings);
  const vis = settings?.navbarVisibility || {};
  const on = (k: string) => vis[k] !== false;
  const menu: SiteMenuItem[] = [];
  if (on("home")) menu.push({ label: w("pw_nav_home"), href: "/portal-properties", children: [] });
  if (on("buy"))
    menu.push({
      label: w("pw_nav_buy"),
      href: "",
      children: [
        { label: w("pw_nav_buy_homes"), href: "/portal-listings?transactionType=Sale" },
        { label: w("pw_nav_buy_projects"), href: "/portal-projects" },
        { label: w("pw_nav_buy_commercial"), href: "/portal-listings?category=Commercial&transactionType=Sale" },
      ],
    });
  if (on("rent"))
    menu.push({
      label: w("pw_nav_rent"),
      href: "",
      children: [
        { label: w("pw_nav_rent_homes"), href: "/portal-listings?transactionType=Rent" },
        { label: w("pw_nav_rent_commercial"), href: "/portal-listings?category=Commercial&transactionType=Lease" },
      ],
    });
  if (on("properties")) menu.push({ label: w("pw_nav_properties"), href: "/portal-listings", children: [] });
  if (on("projects")) menu.push({ label: w("pw_nav_projects"), href: "/portal-projects", children: [] });
  if (on("about")) menu.push({ label: w("pw_nav_about"), href: "/portal-about", children: [] });
  if (on("testimonials")) menu.push({ label: w("pw_nav_reviews"), href: "/portal-testimonials", children: [] });
  // Blog is off until the admin switches it on in Navbar Control
  if (vis.blog === true) menu.push({ label: w("pw_nav_blog"), href: "/portal-blog", children: [] });
  return menu.map((m) => ({
    ...m,
    children: m.children.filter((c) => c.label),
  })).filter((m) => m.label);
}
