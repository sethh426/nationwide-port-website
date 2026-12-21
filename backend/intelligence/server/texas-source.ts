export const TEXAS_SOURCE = {
 state:"TX",
 publisher:"Texas Geographic Information Office",
 catalog:"https://geographic.texas.gov/stratmap/land-parcels.html",
 endpoint:"https://feature.geographic.texas.gov/arcgis/rest/services/Parcels/stratmap_land_parcels_48_most_recent/MapServer/0",
 stage:"candidate_identified",
 productionEnabled:false,
 limitations:["County coverage may be incomplete","Attributes may be absent","Refresh schedules vary by county","Not survey-grade boundaries"],
} as const;
