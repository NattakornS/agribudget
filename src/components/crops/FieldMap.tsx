import { useEffect, useMemo } from "react";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import type { Crop } from "@/types";
import { cn } from "@/lib/utils";

// Standard OpenStreetMap tiles: free to use with attribution (dark mode darkens them with a CSS filter)
const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Glass pill with the crop name, pointing at the field. */
const pinIcon = (crop: Crop, selected: boolean) =>
  L.divIcon({
    className: "field-pin-wrap",
    iconSize: [0, 0],
    html: `<div class="field-pin${selected ? " is-selected" : ""}${crop._shared ? " is-shared" : ""}">
      <span class="field-pin-dot"></span><span class="field-pin-label">${escapeHtml(crop.name)}</span>
    </div>`,
  });

const located = (c: Crop) => c.latitude != null && c.longitude != null;

/** Fits all fields on first load / when the set changes, and flies to the selected one. */
const Camera = ({ crops, selectedId, fitKey }: { crops: Crop[]; selectedId: string | null; fitKey: number }) => {
  const map = useMap();
  const pts = useMemo(() => crops.filter(located).map((c) => [c.latitude!, c.longitude!] as [number, number]), [crops]);
  const ptsKey = pts.map((p) => p.join(",")).join("|");

  useEffect(() => {
    if (pts.length === 1) map.setView(pts[0], 15);
    else if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [60, 60], maxZoom: 16 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, ptsKey, fitKey]);

  useEffect(() => {
    const c = crops.find((x) => x.id === selectedId);
    if (c && located(c)) map.flyTo([c.latitude!, c.longitude!], Math.max(map.getZoom(), 15), { duration: 0.6 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, selectedId]);

  return null;
};

interface FieldMapProps {
  crops: Crop[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Bump to re-fit all fields (the "fit all" button). */
  fitKey?: number;
  className?: string;
}

const FieldMap = ({ crops, selectedId, onSelect, fitKey = 0, className }: FieldMapProps) => {
  return (
    <div className={cn("field-map h-full w-full", className)}>
      <MapContainer center={[13.7, 100.5]} zoom={6} zoomControl={false} className="h-full w-full" attributionControl>
        <TileLayer url={TILE_URL} attribution={ATTRIBUTION} maxZoom={19} />
        <Camera crops={crops} selectedId={selectedId} fitKey={fitKey} />
        {crops.filter(located).map((crop) => (
          <Marker
            key={crop.id}
            position={[crop.latitude!, crop.longitude!]}
            icon={pinIcon(crop, crop.id === selectedId)}
            zIndexOffset={crop.id === selectedId ? 1000 : 0}
            eventHandlers={{ click: () => onSelect(crop.id) }}
            keyboard
            title={crop.name}
          />
        ))}
      </MapContainer>
    </div>
  );
};

export default FieldMap;
