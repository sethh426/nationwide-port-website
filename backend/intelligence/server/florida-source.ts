// Official layer metadata reviewed. Live query and jurisdiction mapping pending.
export const FLORIDA_SOURCE = {
  id: "FL-001",
  endpoint: "https://services9.arcgis.com/Gh9awoU677aKree0/ArcGIS/rest/services/Florida_Statewide_Cadastral/FeatureServer/0",
  state: "FL",
  apnField: "PARCEL_ID",
  objectIdField: "OBJECTID",
  countyCodeField: "CO_NO",
  landUseField: "DOR_UC",
  assessmentYearField: "ASMNT_YR",
  justValueField: "JV",
  enabled: false,
} as const;
// Just value is a tax-roll attribute, not an asking price or verified resale value.
// County codes must be resolved against the official DOR reference before ingestion.
