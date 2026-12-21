// Official catalog and layer metadata reviewed; live queries and usage review pending.
export const MASSACHUSETTS_SOURCE = {
 state:"MA",
 publisher:"MassGIS",
 catalog:"https://www.mass.gov/info-details/massgis-data-property-tax-parcels",
 endpoint:"https://services1.arcgis.com/hGdibHYSPO59RG1h/ArcGIS/rest/services/Massachusetts_Property_Tax_Parcels/FeatureServer/0",
 objectIdField:"OBJECTID",
 parcelMapIdField:"MAP_PAR_ID",
 locationIdField:"LOC_ID",
 polygonTypeField:"POLY_TYPE",
 productionEnabled:false,
} as const;
