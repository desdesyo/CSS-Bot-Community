// Dimension registry for the non-functional MP5A3 visual reference model.
// Values are published external envelope data, not manufacturing tolerances or a blueprint.
export const MP5A3_TECHNICAL_PROFILE = Object.freeze({
  id: 'mp5a3a3-hk-catalog-2018',
  variant: 'MP5A3, 9×19 mm, retractable stock',
  units: 'mm',
  primarySource: {
    title: 'Heckler & Koch Military/Law Enforcement Product Specifications (2018)',
    url: 'https://hk-manuals.s3.amazonaws.com/files/Catalogs/Military/HK_Military_LE_Catalog_2018.pdf',
    page: 41,
    authority: 'manufacturer catalog'
  },
  dimensions: Object.freeze({
    overallLengthRetracted: { value: 535, unit: 'mm', scope: 'MP5A3 catalog range minimum', status: 'published' },
    overallLengthExtended: { value: 694, unit: 'mm', scope: 'MP5A3 catalog range maximum', status: 'published' },
    width: { value: 50, unit: 'mm', status: 'published' },
    height: { value: 260, unit: 'mm', status: 'published' },
    barrelLength: { value: 225, unit: 'mm', status: 'published' },
    sightRadius: { value: 340, unit: 'mm', status: 'published' },
    unloadedMass: { value: 3250, unit: 'g', status: 'published' }
  }),
  identity: Object.freeze({
    calibre: '9×19 mm',
    stock: 'retractable',
    operatingSystemLabel: 'roller-delayed',
    magazineCapacity: '15/30',
    cyclicRate: 'approx. 800 rpm'
  }),
  crossChecks: Object.freeze([
    {
      title: 'H&K MP5 Technical Data (MP5A3)',
      url: 'https://www.culvercitypd.org/files/assets/police/v/1/documents/policies/ccpd-policy-01.08.24_1.pdf',
      page: 848,
      dimensions: { lengthRetracted: 550, lengthExtended: 690, width: 67, height: 230, barrelLength: 225 },
      status: 'conflicting-published-envelope'
    },
    {
      title: 'Small Arms Survey — H&K MP5 identification sheet',
      url: 'https://www.smallarmssurvey.org/sites/default/files/SAS-weapons-sub-machine-guns-Heckler-Koch-MP5.pdf',
      page: 1,
      dimensions: { overallLength: 680, barrelLength: 225 },
      status: 'independent-identification-cross-check'
    }
  ]),
  rules: Object.freeze([
    'The primary profile is a single internally consistent manufacturer catalog row for MP5A3.',
    'Cross-check values are retained, never averaged into fabricated dimensions.',
    'The model must expose source and confidence for every dimension.',
    'Published envelope dimensions are not component-level engineering drawings.',
    'Unspecified component dimensions remain inferred and must be labeled as such.'
  ])
});

export function getMP5A3DimensionRecord() {
  return JSON.parse(JSON.stringify(MP5A3_TECHNICAL_PROFILE));
}

export function validateMP5A3DimensionProfile(profile = MP5A3_TECHNICAL_PROFILE) {
  const required = ['overallLengthRetracted','overallLengthExtended','width','height','barrelLength','sightRadius','unloadedMass'];
  const errors = [];
  for (const key of required) {
    const item = profile?.dimensions?.[key];
    if (!item || !Number.isFinite(item.value) || item.value <= 0 || item.unit !== (key === 'unloadedMass' ? 'g' : 'mm')) {
      errors.push('invalid dimension: ' + key);
    }
  }
  const d = profile?.dimensions || {};
  if (d.overallLengthRetracted?.value >= d.overallLengthExtended?.value) errors.push('retracted length must be less than extended length');
  if (!profile?.primarySource?.url || !profile?.primarySource?.title) errors.push('primary source citation is required');
  if (!Array.isArray(profile?.crossChecks) || profile.crossChecks.length < 1) errors.push('at least one independent cross-check is required');
  return { valid: errors.length === 0, errors, sourceCount: 1 + (profile?.crossChecks?.length || 0) };
}
