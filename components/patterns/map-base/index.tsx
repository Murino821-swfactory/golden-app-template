"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { MapPin } from "lucide-react";
import type { Map as MapLibreMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Skeleton } from "@/components/ui/skeleton";
import { config } from "@/lib/prototype-config";
import type { MapPoint } from "@/lib/listings";
import { mapPlace, movedPoints, useMapPlace } from "@/lib/map-place";

/**
 * map-base — an interactive MapLibre map centred where the config says.
 *
 * Deliberately just the base map: container, dark CARTO tiles, zoom/attribution controls.
 * The propcheck original (`PriceMap.tsx`, 14 KB) is a hexagon price choropleth — that is
 * propcheck's analytics, not a generic map, so only the MapLibre shell is portable.
 * Points (2026-10-09): the offers of the `listings` pattern that carry a location are
 * pinned on it, and the view fits them. A marker's popup is set with `setText`, never HTML —
 * its title is model-written copy.
 *
 * MapLibre is loaded with a dynamic import inside an effect: it touches `window` at module
 * scope, so a static export (`output: "export"`) fails if it is imported at the top level.
 *
 * Phones (2026-10-10): `cooperativeGestures` — one finger scrolls the page past the map,
 * two fingers move it; without it a finger landing on the map trapped the page scroll.
 * MapLibre's own strings (controls, markers, that hint) come from the `map` block of
 * `messages/*.json` through its `locale` option, so nothing on the map is English on a
 * Slovak page. A style that never loads (CARTO down, no network) fires `error` before
 * `load`; it ends in the message instead of an endless skeleton.
 *
 * The place (founder, 2026-12-07): on the golden demo (`tryIt`) "Change location" lets the visitor
 * move the map to their own place — a pin marks the centre, one finger moves the map meanwhile, and
 * "Use this place" keeps it (`lib/map-place.ts`); the offers' pins move with it. A new place is a new
 * map (`MapView` is keyed by it), so loading starts over. `data-map-place` says the place shown.
 */

const MAP_STYLE = "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";

export function MapBase({ points = [] }: { points?: readonly MapPoint[] }) {
  const mapConfig = config.patterns.mapBase;
  const place = useMapPlace();
  const shown = useMemo(() => (place && mapConfig ? movedPoints(points, mapConfig.center, place) : points), [place, mapConfig, points]);
  if (!mapConfig) return null;
  const lat = place?.lat ?? mapConfig.center.lat;
  const lng = place?.lng ?? mapConfig.center.lng;
  const zoom = place?.zoom ?? mapConfig.zoom;
  return <MapView key={`${lat},${lng},${zoom}`} lat={lat} lng={lng} zoom={zoom} points={shown} canPick={config.patterns.landing?.tryIt === true} />;
}

function MapView({ lat, lng, zoom, points, canPick }: { lat: number; lng: number; zoom: number; points: readonly MapPoint[]; canPick: boolean }) {
  const t = useTranslations("map");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [picking, setPicking] = useState(false);
  // Read once: a language switch is a new document, and a new object here would rebuild the map.
  const [locale] = useState<Record<string, string>>(() => ({
    "Map.Title": t("title"),
    "Marker.Title": t("marker"),
    "Popup.Close": t("popupClose"),
    "NavigationControl.ZoomIn": t("zoomIn"),
    "NavigationControl.ZoomOut": t("zoomOut"),
    "NavigationControl.ResetBearing": t("resetBearing"),
    "AttributionControl.ToggleAttribution": t("toggleAttribution"),
    "CooperativeGesturesHandler.MobileHelpText": t("gestureMobile"),
    "CooperativeGesturesHandler.WindowsHelpText": t("gestureWindows"),
    "CooperativeGesturesHandler.MacHelpText": t("gestureMac"),
  }));

  useEffect(() => {
    if (!containerRef.current) return;

    let map: MapLibreMap | null = null;
    let cancelled = false;
    let loaded = false;

    void (async () => {
      try {
        const maplibre = await import("maplibre-gl");
        if (cancelled || !containerRef.current) return;

        const instance = new maplibre.Map({
          container: containerRef.current,
          style: MAP_STYLE,
          center: [lng, lat],
          zoom,
          attributionControl: { compact: true },
          cooperativeGestures: true,
          locale,
        });
        instance.addControl(new maplibre.NavigationControl(), "top-right");
        // The pin takes the palette's accent, so "Change colour" is the only thing that sets it.
        const accent = getComputedStyle(document.documentElement).getPropertyValue("--primary").trim() || undefined;
        for (const point of points) {
          new maplibre.Marker({ color: accent })
            .setLngLat([point.lng, point.lat])
            .setPopup(new maplibre.Popup({ offset: 24 }).setText(point.label))
            .addTo(instance);
        }
        if (points.length > 1) {
          const bounds = new maplibre.LngLatBounds();
          for (const point of points) bounds.extend([point.lng, point.lat]);
          instance.fitBounds(bounds, { padding: 48, maxZoom: 15, duration: 0 });
        }
        instance.on("load", () => {
          loaded = true;
          if (!cancelled) setReady(true);
        });
        // After `load`, an error is one tile; before it, the map has nothing to draw.
        instance.on("error", (e) => {
          if (loaded || cancelled) return;
          console.error("[map-base] the map style failed to load:", e.error);
          setFailed(true);
        });
        map = instance;
        mapRef.current = instance;
      } catch (err) {
        console.error("[map-base] failed to initialise MapLibre:", err);
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
      mapRef.current = null;
      map?.remove();
    };
  }, [lat, lng, zoom, points, locale]);

  /** Picking starts on the place itself (the view may have fitted the pins), and one finger moves the map. */
  function startPicking() {
    const map = mapRef.current;
    if (!map) return;
    map.jumpTo({ center: [lng, lat] });
    map.cooperativeGestures.disable();
    setPicking(true);
  }

  function stopPicking() {
    mapRef.current?.cooperativeGestures.enable();
    setPicking(false);
  }

  /** The centre under the pin is the new place; the store's new place remounts the map there. */
  function keepPlace() {
    const map = mapRef.current;
    if (!map) return;
    const centre = map.getCenter();
    stopPicking();
    mapPlace.set({ lat: centre.lat, lng: centre.lng, zoom: map.getZoom() });
  }

  const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium";
  return (
    <section data-pattern="map-base" data-map-place={`${lat},${lng}`} className="space-y-3">
      <div className="relative overflow-hidden rounded-lg border border-border">
        <div
          ref={containerRef}
          className="h-[320px] w-full sm:h-[480px]"
          aria-label={t("title")}
          role="application"
        />
        {!ready && !failed && (
          <Skeleton className="absolute inset-0" />
        )}
        {failed && (
          <div className="absolute inset-0 flex items-center justify-center bg-card p-6 text-center text-sm text-muted-foreground">
            {t("loadError")}
          </div>
        )}
        {canPick && ready && !picking && (
          <button
            type="button"
            data-map-place-change
            onClick={startPicking}
            className={`${button} absolute left-3 top-3 border border-border bg-card text-card-foreground shadow-lg hover:bg-muted`}
          >
            <MapPin aria-hidden className="size-4" />
            {t("changePlace")}
          </button>
        )}
        {picking && (
          <>
            <MapPin
              aria-hidden
              data-map-place-pin
              className="pointer-events-none absolute left-1/2 top-1/2 size-10 -translate-x-1/2 -translate-y-full fill-primary text-primary-foreground drop-shadow-lg"
            />
            <div className="absolute bottom-3 left-3 right-12 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-border bg-card px-3 py-2 text-sm text-card-foreground shadow-lg">
              <p role="status" className="min-w-[12rem] flex-1">{t("placeHint")}</p>
              <button type="button" data-map-place-use onClick={keepPlace} className={`${button} bg-primary text-primary-foreground hover:opacity-90`}>
                {t("usePlace")}
              </button>
              <button type="button" data-map-place-cancel onClick={stopPicking} className={`${button} text-muted-foreground hover:text-foreground`}>
                {t("cancelPlace")}
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
