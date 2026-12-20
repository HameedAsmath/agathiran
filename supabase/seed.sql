-- =====================================================================
-- Agathiran Trust — seed data (idempotent). Safe to run on production:
-- contains only reference data, never users or secrets.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Permissions catalogue
-- ---------------------------------------------------------------------
insert into public.permissions (key, module, label, description, is_sensitive) values
  ('users.view',                 'users',        'View users',                        'See user list and profiles (no private contact details)', false),
  ('users.approve',              'users',        'Approve volunteers',                'Approve pending signups and grant the volunteer role', false),
  ('users.manage',               'users',        'Manage users',                      'Edit, disable and restore user accounts', true),
  ('users.archive',              'users',        'Archive users',                     'Archive inactive volunteers (history is kept)', true),
  ('admins.manage',              'users',        'Manage admins',                     'Create and manage admin accounts (Super Admin only in practice)', true),
  ('roles.manage',               'users',        'Manage roles & permissions',        'Create custom roles and choose their permissions', true),
  ('volunteers.view',            'volunteers',   'View volunteers',                   'See volunteer skills, locations, languages, availability', false),
  ('volunteers.view_contact',    'volunteers',   'View volunteer contact details',    'See phone, WhatsApp and emergency contacts', true),
  ('volunteers.contact',         'volunteers',   'Contact volunteers',                'Start direct conversations with volunteers', false),
  ('documents.verify',           'volunteers',   'Verify documents',                  'Open private address-proof documents and set verification status', true),
  ('requests.view_all',          'requests',     'View all requests',                 'See drafts and closed requests (scoped by district if set)', false),
  ('requests.create',            'requests',     'Create requests',                   'Create and edit own draft requests', false),
  ('requests.edit',              'requests',     'Edit requests',                     'Edit any request in scope', false),
  ('requests.publish',           'requests',     'Publish requests',                  'Publish, unpublish and duplicate requests', false),
  ('requests.delete',            'requests',     'Delete draft requests',             'Delete requests that were never published', true),
  ('requests.archive',           'requests',     'Archive requests',                  'Archive and cancel requests', false),
  ('requests.view_private',      'requests',     'View private beneficiary details',  'See name, contact and notes about the person being helped', true),
  ('requests.complete',          'requests',     'Confirm completion',                'Mark requests completed or not completed', false),
  ('interests.view',             'allocation',   'View interested volunteers',        'See who has offered to help', false),
  ('allocations.manage',         'allocation',   'Allocate volunteers',               'Allocate, replace and approve withdrawals', false),
  ('external_assignments.manage','allocation',   'Record outside volunteers',         'Mark dates as assigned outside the platform', false),
  ('comments.moderate',          'communication','Moderate comments',                 'Hide or pin comments on requests', false),
  ('messages.send',              'communication','Send direct messages',              'Message individual volunteers', false),
  ('messages.bulk',              'communication','Send bulk messages',                'Send announcements to filtered groups', true),
  ('notifications.send',         'communication','Send notifications',                'Trigger request notifications to matched volunteers', false),
  ('notifications.manage',       'communication','Manage notification settings',      'Configure matching and notification defaults', true),
  ('feedback.manage',            'communication','Manage public feedback',            'Post, edit, hide and delete feedback shown on the public website', false),
  ('tags.manage',                'organisation', 'Manage tags',                       'Create, rename and delete tags', false),
  ('tags.assign',                'organisation', 'Assign tags',                       'Add and remove tags on users', false),
  ('flags.view',                 'organisation', 'View suspicious-user flags',        'See private flags', false),
  ('flags.manage',               'organisation', 'Manage suspicious-user flags',      'Flag users and resolve flags', false),
  ('alerts.view',                'organisation', 'View alerts',                       'See and resolve admin alerts', false),
  ('analytics.view',             'reports',      'View analytics',                    'Dashboards and engagement reports', false),
  ('reports.export',             'reports',      'Export reports',                    'Download CSV exports', true),
  ('email_logs.view',            'reports',      'View delivery logs',                'Email and push delivery monitoring', false),
  ('audit.view',                 'reports',      'View audit logs',                   'See the audit trail', true),
  ('settings.manage',            'settings',     'Manage settings',                   'App settings, thresholds and translations', true),
  ('locations.manage',           'settings',     'Manage locations',                  'Districts and supported towns', false),
  ('categories.manage',          'settings',     'Manage assistance categories',      'Add or edit categories of help', false),
  ('posters.manage',             'settings',     'Manage poster templates',           'Design poster templates', false)
on conflict (key) do update set module = excluded.module, label = excluded.label,
  description = excluded.description, is_sensitive = excluded.is_sensitive;

-- ---------------------------------------------------------------------
-- Roles. super_admin implicitly holds every permission (see is_super_admin()).
-- ---------------------------------------------------------------------
insert into public.roles (key, name, name_ta, description, is_system, is_staff) values
  ('super_admin',           'Super Admin',            'முதன்மை நிர்வாகி',        'Full control of the platform', true, true),
  ('admin',                 'Admin',                  'நிர்வாகி',                 'Trusted member. Gets only the permissions granted to this role.', true, true),
  ('volunteer',             'Volunteer',              'தன்னார்வலர்',              'Approved volunteer', true, false),
  ('request_manager',       'Request Manager',        'தேவை மேலாளர்',             'Creates, edits and publishes requests', false, true),
  ('volunteer_coordinator', 'Volunteer Coordinator',  'தன்னார்வலர் ஒருங்கிணைப்பாளர்', 'Views requests and allocates volunteers', false, true),
  ('communication_manager', 'Communication Manager',  'தொடர்பு மேலாளர்',          'Messages and announcements', false, true),
  ('regional_coordinator',  'Regional Coordinator',   'மண்டல ஒருங்கிணைப்பாளர்',  'Manages requests within assigned districts', false, true),
  ('verification_manager',  'Verification Manager',   'சரிபார்ப்பு மேலாளர்',      'Approves volunteers and verifies documents', false, true)
on conflict (key) do nothing;

with grants(role_key, perm) as (values
  ('admin', 'users.view'), ('admin', 'volunteers.view'), ('admin', 'requests.view_all'),
  ('admin', 'requests.create'), ('admin', 'requests.edit'), ('admin', 'requests.publish'),
  ('admin', 'interests.view'), ('admin', 'allocations.manage'), ('admin', 'requests.complete'),
  ('admin', 'messages.send'), ('admin', 'alerts.view'), ('admin', 'analytics.view'), ('admin', 'flags.view'), ('admin', 'flags.manage'),
  ('admin', 'feedback.manage'), ('communication_manager', 'feedback.manage'),

  ('request_manager', 'requests.view_all'), ('request_manager', 'requests.create'),
  ('request_manager', 'requests.edit'), ('request_manager', 'requests.publish'),
  ('request_manager', 'requests.archive'), ('request_manager', 'requests.view_private'),
  ('request_manager', 'interests.view'), ('request_manager', 'alerts.view'),

  ('volunteer_coordinator', 'requests.view_all'), ('volunteer_coordinator', 'interests.view'),
  ('volunteer_coordinator', 'allocations.manage'), ('volunteer_coordinator', 'volunteers.view'),
  ('volunteer_coordinator', 'volunteers.view_contact'), ('volunteer_coordinator', 'volunteers.contact'),
  ('volunteer_coordinator', 'external_assignments.manage'), ('volunteer_coordinator', 'requests.complete'),
  ('volunteer_coordinator', 'messages.send'), ('volunteer_coordinator', 'alerts.view'),

  ('communication_manager', 'volunteers.view'), ('communication_manager', 'volunteers.contact'),
  ('communication_manager', 'messages.send'), ('communication_manager', 'messages.bulk'),
  ('communication_manager', 'notifications.send'), ('communication_manager', 'comments.moderate'),

  ('regional_coordinator', 'requests.view_all'), ('regional_coordinator', 'requests.create'),
  ('regional_coordinator', 'requests.edit'), ('regional_coordinator', 'requests.publish'),
  ('regional_coordinator', 'interests.view'), ('regional_coordinator', 'allocations.manage'),
  ('regional_coordinator', 'requests.complete'), ('regional_coordinator', 'alerts.view'),
  ('regional_coordinator', 'volunteers.view'),

  ('verification_manager', 'users.view'), ('verification_manager', 'users.approve'),
  ('verification_manager', 'volunteers.view'), ('verification_manager', 'volunteers.view_contact'),
  ('verification_manager', 'documents.verify'), ('verification_manager', 'tags.assign')
)
insert into public.role_permissions (role_id, permission_key)
select r.id, g.perm from grants g join public.roles r on r.key = g.role_key
on conflict do nothing;

-- ---------------------------------------------------------------------
-- Assistance categories (form_fields drives the dynamic request form)
-- ---------------------------------------------------------------------
insert into public.assistance_categories (key, name_en, name_ta, description_en, description_ta, icon, form_fields, default_bring_en, default_bring_ta, sort_order) values
  ('exam_scribe', 'Exam scribe', 'தேர்வு எழுத்தர்',
   'Write an exam as a student dictates the answers.', 'மாணவர் சொல்லும் பதில்களைக் கேட்டு தேர்வு எழுதுங்கள்.',
   'pen-line', '{class_course,exam_name,exam_type,exam_rules,writing_language,gate_close_time,subject}',
   'Photo ID card, 2 blue/black pens, pencil, scale, eraser and a watch',
   'புகைப்பட அடையாள அட்டை, 2 நீல/கருப்பு பேனா, பென்சில், அளவுகோல், அழிப்பான், கைக்கடிகாரம்', 10),
  ('reader', 'Reader', 'வாசிப்பாளர்',
   'Read questions, books or notes aloud.', 'கேள்விகள், புத்தகங்கள், குறிப்புகளை உரக்க வாசியுங்கள்.',
   'book-open', '{class_course,writing_language,pages_or_material,subject}',
   'Photo ID card, and reading glasses if you use them', 'புகைப்பட அடையாள அட்டை, தேவைப்பட்டால் மூக்குக்கண்ணாடி', 20),
  ('travel_escort', 'Travel escort', 'பயணத் துணை',
   'Help someone board a train or bus and reach safely.', 'ரயில் அல்லது பேருந்தில் பாதுகாப்பாக ஏறி இறங்க உதவுங்கள்.',
   'train-front', '{travel_from,travel_to,travel_mode}',
   'Photo ID card, charged phone and a water bottle', 'புகைப்பட அடையாள அட்டை, சார்ஜ் செய்த போன், தண்ணீர் பாட்டில்', 30),
  ('audiobook_recording', 'Audiobook recording', 'ஒலிப்புத்தகப் பதிவு',
   'Record textbooks and stories in your voice.', 'பாடப்புத்தகங்களையும் கதைகளையும் உங்கள் குரலில் பதிவு செய்யுங்கள்.',
   'mic', '{writing_language,pages_or_material,class_course,subject}',
   'A quiet room, a phone or recorder, and earphones', 'அமைதியான அறை, போன் அல்லது ரெக்கார்டர், இயர்போன்', 40),
  ('assignment_support', 'Assignment support', 'ஒப்படைப்பு உதவி',
   'Help write, type or read notes for assignments.', 'ஒப்படைப்புகளை எழுத, தட்டச்சு செய்ய, வாசிக்க உதவுங்கள்.',
   'notebook-pen', '{class_course,subject,writing_language,pages_or_material}',
   'Pen and paper, or a laptop', 'பேனா, காகிதம் அல்லது லேப்டாப்', 50),
  ('event_help', 'Event help', 'நிகழ்ச்சி உதவி',
   'Support at events, camps and gatherings.', 'நிகழ்ச்சிகள், முகாம்கள், கூட்டங்களில் உதவுங்கள்.',
   'calendar-heart', '{}', 'Photo ID card and a charged phone', 'புகைப்பட அடையாள அட்டை, சார்ஜ் செய்த போன்', 60),
  ('other', 'Other assistance', 'பிற உதவி',
   'Forms, hospital visits, and other everyday needs.', 'படிவங்கள், மருத்துவமனை வருகைகள் மற்றும் அன்றாடத் தேவைகள்.',
   'hand-heart', '{}', 'Photo ID card and a charged phone', 'புகைப்பட அடையாள அட்டை, சார்ஜ் செய்த போன்', 70)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- Languages
-- ---------------------------------------------------------------------
insert into public.languages (code, name_en, name_ta, sort_order) values
  ('ta', 'Tamil', 'தமிழ்', 10),
  ('en', 'English', 'ஆங்கிலம்', 20),
  ('hi', 'Hindi', 'இந்தி', 30),
  ('te', 'Telugu', 'தெலுங்கு', 40),
  ('ml', 'Malayalam', 'மலையாளம்', 50),
  ('kn', 'Kannada', 'கன்னடம்', 60),
  ('ur', 'Urdu', 'உருது', 70),
  ('sa', 'Sanskrit', 'சமஸ்கிருதம்', 80),
  ('fr', 'French', 'பிரெஞ்சு', 90),
  ('isl', 'Indian Sign Language', 'இந்திய சைகை மொழி', 100)
on conflict (code) do nothing;

-- ---------------------------------------------------------------------
-- Tamil Nadu districts (38)
-- ---------------------------------------------------------------------
insert into public.districts (name_en, name_ta) values
  ('Ariyalur', 'அரியலூர்'), ('Chengalpattu', 'செங்கல்பட்டு'), ('Chennai', 'சென்னை'),
  ('Coimbatore', 'கோயம்புத்தூர்'), ('Cuddalore', 'கடலூர்'), ('Dharmapuri', 'தருமபுரி'),
  ('Dindigul', 'திண்டுக்கல்'), ('Erode', 'ஈரோடு'), ('Kallakurichi', 'கள்ளக்குறிச்சி'),
  ('Kancheepuram', 'காஞ்சிபுரம்'), ('Kanniyakumari', 'கன்னியாகுமரி'), ('Karur', 'கரூர்'),
  ('Krishnagiri', 'கிருஷ்ணகிரி'), ('Madurai', 'மதுரை'), ('Mayiladuthurai', 'மயிலாடுதுறை'),
  ('Nagapattinam', 'நாகப்பட்டினம்'), ('Namakkal', 'நாமக்கல்'), ('Nilgiris', 'நீலகிரி'),
  ('Perambalur', 'பெரம்பலூர்'), ('Pudukkottai', 'புதுக்கோட்டை'), ('Ramanathapuram', 'இராமநாதபுரம்'),
  ('Ranipet', 'இராணிப்பேட்டை'), ('Salem', 'சேலம்'), ('Sivaganga', 'சிவகங்கை'),
  ('Tenkasi', 'தென்காசி'), ('Thanjavur', 'தஞ்சாவூர்'), ('Theni', 'தேனி'),
  ('Thoothukudi', 'தூத்துக்குடி'), ('Tiruchirappalli', 'திருச்சிராப்பள்ளி'), ('Tirunelveli', 'திருநெல்வேலி'),
  ('Tirupathur', 'திருப்பத்தூர்'), ('Tiruppur', 'திருப்பூர்'), ('Tiruvallur', 'திருவள்ளூர்'),
  ('Tiruvannamalai', 'திருவண்ணாமலை'), ('Tiruvarur', 'திருவாரூர்'), ('Vellore', 'வேலூர்'),
  ('Viluppuram', 'விழுப்புரம்'), ('Virudhunagar', 'விருதுநகர்')
on conflict (state, name_en) do nothing;

-- Starter towns/areas around Madurai (the trust's home district). More can be added in Settings.
insert into public.supported_locations (district_id, name_en, name_ta)
select d.id, l.name_en, l.name_ta
from public.districts d
join (values
  ('Madurai', 'Madurai City', 'மதுரை நகரம்'),
  ('Madurai', 'Anna Nagar', 'அண்ணா நகர்'),
  ('Madurai', 'K.K. Nagar', 'கே.கே. நகர்'),
  ('Madurai', 'Thirunagar', 'திருநகர்'),
  ('Madurai', 'Thiruparankundram', 'திருப்பரங்குன்றம்'),
  ('Madurai', 'Melur', 'மேலூர்'),
  ('Madurai', 'Usilampatti', 'உசிலம்பட்டி'),
  ('Madurai', 'Thirumangalam', 'திருமங்கலம்'),
  ('Madurai', 'Vadipatti', 'வாடிப்பட்டி'),
  ('Dindigul', 'Dindigul Town', 'திண்டுக்கல் நகரம்'),
  ('Theni', 'Theni Town', 'தேனி நகரம்'),
  ('Virudhunagar', 'Virudhunagar Town', 'விருதுநகர் நகரம்'),
  ('Sivaganga', 'Sivaganga Town', 'சிவகங்கை நகரம்'),
  ('Chennai', 'Chennai City', 'சென்னை நகரம்'),
  ('Tiruchirappalli', 'Tiruchirappalli City', 'திருச்சி நகரம்'),
  ('Coimbatore', 'Coimbatore City', 'கோவை நகரம்')
) as l(district, name_en, name_ta) on l.district = d.name_en
on conflict (district_id, name_en) do nothing;

-- ---------------------------------------------------------------------
-- App settings (thresholds are suggestions; editable by Super Admin)
-- ---------------------------------------------------------------------
insert into public.app_settings (key, value, description, is_public) values
  ('contact.coordinators', '[{"name":"Yukesh","phone":"9042494852"},{"name":"Vinoth Kannan","phone":"9524882011"}]',
     'Coordinator contacts shown on the public site', true),
  ('contact.email', '"agathirantrust@gmail.com"', 'Public contact email (edit in Settings)', true),
  ('engagement.no_login_days', '30', 'Mark low engagement after this many days without login', false),
  ('engagement.no_activity_days', '60', 'Mark inactive after this many days without meaningful activity', false),
  ('engagement.no_interest_days', '90', 'Flag volunteers with no interest submitted for this many days', false),
  ('engagement.new_days', '14', 'Volunteers are "new" for this many days after approval', false),
  ('alerts.unfilled_days_before', '2', 'Urgent alert if a request is this close and not fully allocated', false),
  ('alerts.low_interest_hours', '48', 'Warn if a published request has no interest after this many hours', false),
  ('alerts.late_withdrawal_hours', '48', 'Withdrawals within this many hours of the event are urgent', false),
  ('reminders.hours_before', '[24, 3]', 'Send assignment reminders this many hours before', false),
  ('matching.notify_radius', '"district"', 'Notify volunteers in same location or district', false),
  ('documents.retention_days', '90', 'Delete verification documents this many days after review', false),
  ('sessions.staff_max_hours', '12', 'Staff must sign in again after this many hours', false),
  ('sessions.sensitive_reauth_minutes', '15', 'Sensitive admin actions require a sign-in within this many minutes', false)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- Poster templates
-- ---------------------------------------------------------------------
insert into public.poster_templates (key, name, layout, config, is_default) values
  ('appeal_navy', 'Navy appeal', 'appeal',
   '{"primary":"#1c3d6e","accent":"#f6c33a","secondary":"#e8590c","background":"#fbf6ec","text":"#1b2433","pattern":"none","fields":{"date":true,"time":true,"place":true,"needed":true,"contact":true,"qr":true,"logo":true}}', true),
  ('teal_classic', 'Teal classic', 'classic',
   '{"primary":"#0f5f53","accent":"#f2b544","background":"#fbf8f1","text":"#12302b","font":"sans","fields":{"date":true,"time":true,"place":true,"needed":true,"contact":true,"qr":true,"logo":true}}', false),
  ('marigold_bold', 'Marigold bold', 'bold',
   '{"primary":"#b4540a","accent":"#0f5f53","background":"#fff4dc","text":"#2a1a07","font":"sans","fields":{"date":true,"time":true,"place":true,"needed":true,"contact":true,"qr":true,"logo":true}}', false),
  ('night_minimal', 'Night minimal', 'minimal',
   '{"primary":"#7fd6c2","accent":"#f2b544","background":"#0f1f1c","text":"#eef5f2","font":"sans","fields":{"date":true,"time":true,"place":true,"needed":true,"contact":false,"qr":true,"logo":true}}', false)
on conflict (key) do nothing;
