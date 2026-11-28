# WG 2.0 — Detroit West Village: rainy blue-hour block

## Direction

WG 2.0 is a playable, low-rise residential/commercial block inspired by Detroit's West Village Historic District. It is not a generic European old town and must not use Nordic/Viking timber houses, medieval arches, castle-like portals, or a continuous row of identical tenements.

The reference district is roughly bounded by Jefferson, Kercheval, Parker and Seyburn. Detroit's historic-district documentation describes an irregular street grid, short narrow cross streets, service alleys, consistent but slightly varied setbacks, small front lawns, mature trees, brick and clapboard houses, two-family homes, apartment buildings, terrace rows and neighborhood commercial strips. Detached garages are generally placed behind houses and oriented toward alleys.

Primary sources:
- City of Detroit, West Village Historic District Final Report: https://detroitmi.gov/sites/detroitmi.localhost/files/2018-08/West%20Village%20HD%20Final%20Report.pdf
- Detroit Historical Society, West Village Historic District: https://www.detroithistorical.org/learn/online-research/encyclopedia-of-detroit/west-village-historic-district
- City of Detroit, Historic District staff report describing materials and alley-facing garages: https://detroitmi.gov/sites/detroitmi.localhost/files/hdc-staff-reports/2023-05/%2323-8326_7840%20Van%20Dyke-Staff%20Report-May%2010%202023%20-%20REVISED.pdf

## Visual treatment

- Time: blue-hour twilight, shortly after rainfall; no bright orange sunset disc.
- Sky: layered cool navy, slate blue and muted violet cloud cover with a restrained warm horizon.
- Surfaces: wet dark asphalt, concrete repairs, curb gutters, shallow irregular puddles, water runoff on brick and clapboard.
- Lighting: sparse warm sodium/porch/window practicals against cool ambient dusk.
- Architecture: modest 1–2 storey brick duplexes, painted clapboard houses, shallow porches, simple low-slope/flat roofs, small corner retail and occasional low-rise apartments.
- Street furniture: timber utility poles, overhead service wires, picket fences, bins, parked older cars, detached rear garages.

## Playable layout

- Keep the main north/south combat street and east/west cross streets open.
- Maintain distinct sidewalk/road elevation and collision.
- Place detached garages along rear service alleys, with gates/fences defining yards.
- Keep entrances and cross-street sightlines clear; decorative geometry must not create invisible blockers.
- All map collision volumes must be checked against both player movement and bot A* navigation.
- Preserve mobile-friendly batching and reflection budgets.

## Acceptance checklist

- No Viking/Nordic house silhouettes or medieval arch portals.
- No all-frontages-as-shops treatment; retail is limited to corner nodes.
- Building heights remain predominantly one to two storeys.
- Rear garages visibly face service alleys.
- Blue-hour wet-ground mood reads clearly at gameplay camera height.
- Player and bots can traverse both cross streets and all intended alley mouths.
- Run `node --test engine/v2/engine.test.mjs` and inspect fresh in-game screenshots before calling the map visually approved.
