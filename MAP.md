# Chișinău Taxi map

The December 13, 2026 Geofabrik Moldova extract supplies OpenStreetMap ways, sector boundaries, forests, parks and building parts. Terrain uses Copernicus GLO-30 tiles N47 E028 and N46 E028. Coordinates are local X east and Z south in approximate metres. Keep city.json and trip.json for the hand-authored centre and original fare.

From dist with Python, osmium, Shapely 2, NumPy, Pillow, SciPy and NetworkX installed, place the two DEMs at /tmp/dem.tif and /tmp/N46_00_E028.tif and the extract at /tmp/md.pbf. Run these steps in order.

```sh
python ../extract-east.py /tmp/md.pbf
python ../fares.py
python ../extensions.py
python ../pack-east.py
python ../gates.py /tmp/md.pbf
python ../finish-city.py
```

A new OSM snapshot can change turn indices. Verify sectorTurns and junctions in game.js against the generated itineraries. The route generator uses direction tags and road class, with no live traffic or turn restrictions. Estimated heights and repeated architectural details fill gaps in the source data. The local street graph for recovering a missed turn is bidirectional.

Generate fares before packing so the full Dacia approach is included across the municipal boundary. The last six fares include Romanian turn cues in field four. The terminal, studio, church, industrial and civic details are keyed by footprint vertices in game.js. Recheck them when changing snapshots. Free-drive hashes use the liber- prefix. The TV tower is placed at the mapped height of 196 metres.

## Bridge profiles

After finish-city.py, run `python ../bridges.py /tmp/md.pbf` from dist with osmium and Shapely 2 and the same Geofabrik Moldova extract. Rebuild whenever the road order or geometry changes. bridges.json maps road indices to OpenStreetMap way IDs (zero for connecting ramps) and sampled distances and offsets in metres. Deck heights and pier positions are gameplay estimates. Split ways and paired carriageways may represent one structure.

## Driving directions and signals

Run `python ../rules.py /tmp/md.pbf` from dist after repacking roads. The inputs are the same Geofabrik Moldova extract, osmium and Shapely 2. The two road arrays encode bidirectional (0), forward (1), reverse (-1) and excluded (±2 or null) ways. Geometry matching includes a proximity fallback for clipped roads. Rebuild whenever the road order changes. The third array contains OSM traffic signal nodes. The game places heads on incoming edges and uses a simulated 28-second cycle. Timing and lane positions are illustrative. No turn restriction relations or conditional access schedules are parsed.

## Dispatch

Run `python ../dispatch.py /tmp/md.pbf` from dist after rules.py with the matching Moldova extract, osmium and Shapely. The sample contains 2,712 potential pickup / drop-off points on named roads in five mapped sectors and Durlești. The client looks for a clear curb and checks directed paths for both legs before offering the job. The game pays a fixed quote of 22 MDL plus 35 MDL per passenger kilometre rounded to whole MDL.
