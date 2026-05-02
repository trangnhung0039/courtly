'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import Link from 'next/link';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { API_URL } from '@/lib/api';

export type MapBranch = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  avg_rating: number;
  default_price: number | null;
  address: string | null;
  images?: string[];
  total_courts?: number;
  total_reviews?: number;
  city?: string | null;
  district?: string | null;
};

export type BranchMapViewProps = {
  onBranchesLoaded?: (p: {
    branches: MapBranch[];
    radiusKm: number;
    center: { lat: number; lng: number };
  }) => void;
  /** Gọi một lần khi có/không có GPS (null = từ chối hoặc không hỗ trợ). */
  onUserLocation?: (pos: { lat: number; lng: number } | null) => void;
  onSelectBranchId?: (id: string | null) => void;
  flyTo?: { id: string; lat: number; lng: number } | null;
  onFlyComplete?: () => void;
  className?: string;
};

const HCMC = { lat: 10.7769, lng: 106.7009 };
const DEBOUNCE_MS = 400;

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN ?? '';

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function radiusKmCoveringViewport(map: mapboxgl.Map): number {
  const b = map.getBounds();
  if (!b) return 10;
  const c = map.getCenter();
  const ne = b.getNorthEast();
  const sw = b.getSouthWest();
  const corners = [
    { lat: ne.lat, lng: ne.lng },
    { lat: sw.lat, lng: sw.lng },
    { lat: ne.lat, lng: sw.lng },
    { lat: sw.lat, lng: ne.lng },
  ];
  let maxD = 0;
  for (const p of corners) {
    const d = haversineKm(c.lat, c.lng, p.lat, p.lng);
    if (d > maxD) maxD = d;
  }
  return Math.min(50, Math.max(1, maxD));
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatVnd(n: number | null) {
  if (n == null) return '—';
  return `${new Intl.NumberFormat('vi-VN').format(n)} đ`;
}

function branchesToFeatureCollection(branches: MapBranch[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: branches.map((b) => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [b.lng, b.lat] },
      properties: {
        id: b.id,
        name: b.name,
        address: b.address ?? '',
        avg_rating: b.avg_rating,
        default_price: b.default_price,
        thumb: b.images?.[0] ?? '',
        total_courts: b.total_courts ?? 0,
        total_reviews: b.total_reviews ?? 0,
      },
    })),
  };
}

function getUserLngLat(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
}

export function BranchMapView({
  onBranchesLoaded,
  onUserLocation,
  onSelectBranchId,
  flyTo,
  onFlyComplete,
  className = '',
}: BranchMapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const popupRef = useRef<mapboxgl.Popup | null>(null);
  const onBranchesLoadedRef = useRef(onBranchesLoaded);
  const onUserLocationRef = useRef(onUserLocation);
  const onSelectBranchIdRef = useRef(onSelectBranchId);
  const onFlyCompleteRef = useRef(onFlyComplete);
  const [mapError, setMapError] = useState(false);
  const [missingToken, setMissingToken] = useState(() => !MAPBOX_TOKEN.trim());

  onBranchesLoadedRef.current = onBranchesLoaded;
  onUserLocationRef.current = onUserLocation;
  onSelectBranchIdRef.current = onSelectBranchId;
  onFlyCompleteRef.current = onFlyComplete;

  const loadBranches = useCallback(async (map: mapboxgl.Map) => {
    const center = map.getCenter();
    const radius = radiusKmCoveringViewport(map);
    const params = new URLSearchParams({
      lat: String(center.lat),
      lng: String(center.lng),
      radius: String(Math.round(radius * 100) / 100),
    });
    try {
      const res = await fetch(`${API_URL}/api/v1/branches/map?${params}`);
      if (!res.ok) throw new Error('map api');
      const json = (await res.json()) as { data?: MapBranch[] };
      const data = json.data ?? [];
      if (!containerRef.current?.isConnected) return;
      setMapError(false);
      const src = map.getSource('branches') as mapboxgl.GeoJSONSource | undefined;
      if (src) src.setData(branchesToFeatureCollection(data));
      onBranchesLoadedRef.current?.({
        branches: data,
        radiusKm: Math.round(radius * 10) / 10,
        center: { lat: center.lat, lng: center.lng },
      });
    } catch {
      if (!containerRef.current?.isConnected) return;
      setMapError(true);
      const src = map.getSource('branches') as mapboxgl.GeoJSONSource | undefined;
      if (src) src.setData({ type: 'FeatureCollection', features: [] });
      onBranchesLoadedRef.current?.({
        branches: [],
        radiusKm: Math.round(radius * 10) / 10,
        center: { lat: center.lat, lng: center.lng },
      });
    }
  }, []);

  useEffect(() => {
    if (!flyTo || !mapRef.current) return;
    const m = mapRef.current;
    const done = () => onFlyCompleteRef.current?.();
    m.flyTo({
      center: [flyTo.lng, flyTo.lat],
      zoom: Math.min(14, Math.max(m.getZoom(), 12.5)),
      essential: true,
    });
    m.once('moveend', done);
    return () => {
      m.off('moveend', done);
    };
  }, [flyTo]);

  useEffect(() => {
    if (missingToken) return;

    const root = containerRef.current;
    if (!root) return;

    mapboxgl.accessToken = MAPBOX_TOKEN;

    let cancelled = false;
    let map: mapboxgl.Map | null = null;

    const scheduleReload = () => {
      const m = map;
      if (!m) return;
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        loadBranches(m);
      }, DEBOUNCE_MS);
    };

    const onClusterClick = (e: mapboxgl.MapLayerMouseEvent) => {
      const m = map;
      if (!m) return;
      const feats = m.queryRenderedFeatures(e.point, { layers: ['clusters'] });
      const f = feats[0];
      if (!f?.properties || f.properties.cluster_id == null) return;
      const clusterId = f.properties.cluster_id;
      const src = m.getSource('branches') as mapboxgl.GeoJSONSource;
      const geom = f.geometry as GeoJSON.Point;
      const [lng, lat] = geom.coordinates;

      src.getClusterExpansionZoom(Number(clusterId), (err, zoom) => {
        if (err || cancelled) return;
        m.easeTo({
          center: [lng, lat],
          zoom: zoom ?? m.getZoom() + 2,
        });
      });
    };

    const onPointClick = (e: mapboxgl.MapLayerMouseEvent) => {
      const m = map;
      if (!m || !e.features?.[0]) return;
      popupRef.current?.remove();
      const feat = e.features[0];
      const props = feat.properties as Record<string, string | number | null | undefined>;
      const coords = (feat.geometry as GeoJSON.Point).coordinates as [number, number];
      const name = String(props.name ?? '');
      const address = String(props.address ?? '');
      const rating =
        typeof props.avg_rating === 'number' && !Number.isNaN(props.avg_rating)
          ? Number(props.avg_rating).toFixed(1)
          : '—';
      const price =
        props.default_price != null && props.default_price !== ''
          ? formatVnd(Number(props.default_price))
          : '—';
      const id = String(props.id ?? '');
      const thumb = String(props.thumb ?? '');
      const tc = Number(props.total_courts ?? 0);
      const tr = Number(props.total_reviews ?? 0);
      const addrHtml = address ? `<p class="mb-1 text-xs text-grey-500">${escapeHtml(address)}</p>` : '';
      const imgHtml = thumb
        ? `<div class="mb-2 rounded-lg overflow-hidden h-[100px] bg-grey-100"><img src="${escapeHtml(thumb)}" alt="" class="w-full h-full object-cover"/></div>`
        : `<div class="mb-2 h-[72px] rounded-lg bg-grey-100 flex items-center justify-center text-grey-400 text-xs">Chưa có ảnh</div>`;

      onSelectBranchIdRef.current?.(id);

      const p = new mapboxgl.Popup({ maxWidth: '300px' })
        .setLngLat(coords)
        .setHTML(
          `<div class="text-[13px] text-grey-900" style="font-family:system-ui,sans-serif">
            ${imgHtml}
            <p class="font-semibold m-0 mb-1">${escapeHtml(name)}</p>
            ${addrHtml}
            <p class="m-0 mb-1 text-xs text-grey-600">${tc} sân · ${tr} đánh giá · ${rating}★</p>
            <p class="m-0 mb-2 text-xs font-semibold text-grey-800">Giá từ: ${price}</p>
            <a href="/branches/${escapeHtml(id)}" class="text-sm font-semibold no-underline" style="color:#4988C4">Xem chi tiết</a>
          </div>`,
        )
        .addTo(m);
      popupRef.current = p;
    };

    const setCursorPointer = () => {
      if (map) map.getCanvas().style.cursor = 'pointer';
    };
    const resetCursor = () => {
      if (map) map.getCanvas().style.cursor = '';
    };

    (async () => {
      const userPos = await getUserLngLat();
      if (!cancelled) {
        onUserLocationRef.current?.(userPos);
      }
      if (cancelled || !containerRef.current) return;

      const center = userPos ?? HCMC;
      // Có GPS: zoom vừa phải (bấm nút định vị cũng bị giới hạn qua fitBoundsOptions)
      const startZoom = userPos ? 13.8 : 11;

      map = new mapboxgl.Map({
        container: containerRef.current,
        style: 'mapbox://styles/mapbox/streets-v12',
        center: [center.lng, center.lat],
        zoom: startZoom,
      });
      mapRef.current = map;

      map.addControl(new mapboxgl.NavigationControl(), 'top-right');
      // Mapbox GeolocateControl gọi fitBounds theo coords.accuracy; accuracy lớn → zoom cả nước.
      // Tắt follow/track mặc định, tự flyTo mức phố.
      const geolocate = new mapboxgl.GeolocateControl({
        positionOptions: { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
        trackUserLocation: false,
        followUserLocation: false,
        showAccuracyCircle: false,
        showUserHeading: true,
      });
      map.addControl(geolocate, 'top-right');
      geolocate.on('geolocate', (e) => {
        if (cancelled || !map) return;
        const { longitude, latitude } = e.coords;
        map.flyTo({
          center: [longitude, latitude],
          zoom: 13.5,
          essential: true,
        });
      });

      map.on('load', () => {
        if (cancelled || !map) return;

        map.addSource('branches', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
          cluster: true,
          clusterMaxZoom: 14,
          clusterRadius: 56,
        });

        map.addLayer({
          id: 'clusters',
          type: 'circle',
          source: 'branches',
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': '#4988C4',
            'circle-radius': ['step', ['get', 'point_count'], 18, 10, 22, 50, 28],
            'circle-opacity': 0.88,
            'circle-stroke-width': 2,
            'circle-stroke-color': '#1C4D8D',
          },
        });

        map.addLayer({
          id: 'cluster-count',
          type: 'symbol',
          source: 'branches',
          filter: ['has', 'point_count'],
          layout: {
            'text-field': ['get', 'point_count_abbreviated'],
            'text-font': ['DIN Offc Pro Medium', 'Arial Unicode MS Bold'],
            'text-size': 12,
          },
          paint: {
            'text-color': '#ffffff',
          },
        });

        map.addLayer({
          id: 'unclustered-point',
          type: 'circle',
          source: 'branches',
          filter: ['!', ['has', 'point_count']],
          paint: {
            'circle-color': '#4988C4',
            'circle-radius': 9,
            'circle-stroke-width': 2,
            'circle-stroke-color': '#1C4D8D',
            'circle-opacity': 0.9,
          },
        });

        map.on('click', 'clusters', onClusterClick);
        map.on('click', 'unclustered-point', onPointClick);
        map.on('mouseenter', 'clusters', setCursorPointer);
        map.on('mouseleave', 'clusters', resetCursor);
        map.on('mouseenter', 'unclustered-point', setCursorPointer);
        map.on('mouseleave', 'unclustered-point', resetCursor);

        void loadBranches(map);

        map.on('moveend', scheduleReload);
        map.on('zoomend', scheduleReload);
      });
    })();

    return () => {
      cancelled = true;
      if (debounceRef.current) clearTimeout(debounceRef.current);
      popupRef.current?.remove();
      popupRef.current = null;
      map?.remove();
      map = null;
      mapRef.current = null;
    };
  }, [missingToken, loadBranches]);

  const mapWrapClass = `w-full rounded-2xl border border-grey-100 overflow-hidden ${className}`.trim();

  return (
    <div className="flex flex-col gap-3">
      {missingToken && (
        <div
          className="rounded-2xl border border-grey-100 bg-grey-25 px-4 py-3 text-sm text-grey-900"
          role="alert"
        >
          <p className="font-medium m-0 mb-1">Thiếu Mapbox access token</p>
          <p className="text-grey-500 m-0">
            Thêm <code className="text-xs">NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN</code> vào{' '}
            <code className="text-xs">apps/web/.env.local</code> (token public{' '}
            <code className="text-xs">pk.*</code>).
          </p>
        </div>
      )}

      {mapError && (
        <div
          className="rounded-2xl border border-grey-100 bg-red-light px-4 py-3 text-sm text-grey-900"
          role="alert"
        >
          <p className="font-medium m-0 mb-1">Bản đồ tạm thời không khả dụng</p>
          <p className="text-grey-500 m-0 mb-2">
            Bạn có thể tìm cơ sở theo danh sách thay thế.
          </p>
          <Link
            href="/branches"
            className="text-primary font-semibold text-sm hover:underline"
          >
            Xem danh sách cơ sở
          </Link>
        </div>
      )}

      <div
        ref={containerRef}
        className={mapWrapClass}
        aria-label="Bản đồ cơ sở"
      />
    </div>
  );
}
