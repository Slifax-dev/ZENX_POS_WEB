export const hasFeaturePermission = (permissions, featureName) => {
  const feature = permissions?.find(item => item?.feature === featureName);

  if (!feature) {
    return false;
  }

  const subFeatures = feature?.subFeatures || [];

  // Features like Dashboard, Sales/Billing,
  // Day Close, Business Profile etc.
  // have null subFeature.
  if (subFeatures.length === 0) {
    return false;
  }

  return subFeatures.some(sub => Number(sub?.view) === 1);
};

// ======================================================
// SUB FEATURE PERMISSION
// ======================================================

export const hasSubFeaturePermission = (
  permissions,
  featureName,
  subFeatureName,
) => {
  const feature = permissions?.find(item => item?.feature === featureName);

  if (!feature) {
    return false;
  }

  const subFeature = feature?.subFeatures?.find(
    item => item?.subFeature === subFeatureName,
  );

  return Number(subFeature?.view) === 1;
};

// ======================================================
// COMMON FUNCTION
// ======================================================

export const canView = (permissions, featureName, subFeatureName = null) => {
  if (subFeatureName) {
    return hasSubFeaturePermission(permissions, featureName, subFeatureName);
  }

  return hasFeaturePermission(permissions, featureName);
};

