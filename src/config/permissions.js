const ACTIONS = [
  { key: 'list', label: 'List' },
  { key: 'add', label: 'Add' },
  { key: 'edit', label: 'Edit' },
  { key: 'delete', label: 'Delete' }
];

const PERMISSION_MODULES = [
  { key: 'navbar', label: 'Navbar' },
  { key: 'about-us', label: 'About Us' },
  { key: 'management', label: 'Management' },
  { key: 'banners', label: 'Banners' },
  { key: 'activities', label: 'Kshatriya Samaj Activities' },
  { key: 'news-events', label: 'Latest News & Events' },
  { key: 'polls', label: 'Community Polls' },
  { key: 'bookings', label: 'Wadi Bookings' },
  { key: 'members', label: 'Members & Approvals' },
  { key: 'family-matrimonial', label: 'Family & Matrimonial' },
  { key: 'business-jobs', label: 'Business & Jobs' },
  { key: 'donors-requests', label: 'Donors & Requests' },
  { key: 'notifications', label: 'Notifications' },
  { key: 'reports', label: 'Reports' },
  { key: 'roles', label: 'User Roles & App Settings' },
  { key: 'master', label: 'Master (Country, State, City)' }
];

const PERMISSIONS = [
  { key: 'dashboard.view', label: 'Dashboard' },
  { key: 'settings.edit', label: 'Site & Theme Config Edit', module: 'settings', module_label: 'Site & Theme Config', action: 'edit', action_label: 'Edit' },
  ...PERMISSION_MODULES.flatMap((module) => ACTIONS.map((action) => ({
    key: `${module.key}.${action.key}`,
    label: `${module.label} ${action.label}`,
    module: module.key,
    module_label: module.label,
    action: action.key,
    action_label: action.label
  })))
];

const LEGACY_PERMISSION_KEYS = [
  'navbar.manage',
  'about-us.manage',
  'management.manage',
  'banners.manage',
  'activities.manage',
  'news-events.manage',
  'bookings.manage',
  'news.manage',
  'events.manage',
  'settings.manage'
];

const ALL_PERMISSION_KEYS = [
  ...PERMISSIONS.map((permission) => permission.key),
  ...LEGACY_PERMISSION_KEYS
];

module.exports = {
  ACTIONS,
  ALL_PERMISSION_KEYS,
  LEGACY_PERMISSION_KEYS,
  PERMISSION_MODULES,
  PERMISSIONS
};
