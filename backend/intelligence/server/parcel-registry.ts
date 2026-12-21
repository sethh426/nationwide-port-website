// Metadata reviewed against the official layer on 2026-12-21.
// Not enabled for ingestion until county mapping and live queries are tested.
export const PARCEL_SOURCE_REGISTRY = {
  "IN-001": {
    publisher: "Indiana Geographic Information Office",
    endpoint: "https://gisdata.in.gov/server/rest/services/Hosted/Parcel_Boundaries_of_Indiana_Current/FeatureServer/0",
    state: "IN",
    apnField: "state_parcel_id",
    countyFipsField: "county_fips",
    objectIdField: "objectid",
    classificationField: "dlgf_prop_class_code",
    status: "metadata_reviewed",
    acreageField: null,
    enabled: false,
  },
} as const;
