/** @type {readonly [string, ...string[]]} */
export const AMENITIES = [
  'parking', 'changing_room', 'shower', 'lighting',
  'air_conditioning', 'wifi', 'pro_shop', 'canteen',
  'locker', 'water_dispenser',
];

export const AMENITY_LABELS = {
  parking: 'Bãi đỗ xe',
  changing_room: 'Phòng thay đồ',
  shower: 'Nhà tắm',
  lighting: 'Hệ thống đèn',
  air_conditioning: 'Điều hòa',
  wifi: 'WiFi',
  pro_shop: 'Cửa hàng dụng cụ',
  canteen: 'Căn-tin',
  locker: 'Tủ khóa',
  water_dispenser: 'Máy nước',
};

/** @type {readonly [string, ...string[]]} */
export const COURT_TYPES = ['single', 'double', 'multi'];

export const COURT_TYPE_LABELS = {
  single: 'Đơn',
  double: 'Đôi',
  multi: 'Đa năng',
};

/** @type {readonly [string, ...string[]]} */
export const SURFACE_TYPES = ['pvc', 'wood', 'concrete', 'synthetic'];

export const SURFACE_TYPE_LABELS = {
  pvc: 'PVC',
  wood: 'Gỗ',
  concrete: 'Bê tông',
  synthetic: 'Nhựa tổng hợp',
};

export const SLOT_DURATIONS = [30, 60, 90, 120];

export const COURT_STATUS = {
  ACTIVE: 'ACTIVE',
  LOCKED: 'LOCKED',
};
