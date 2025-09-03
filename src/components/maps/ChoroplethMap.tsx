// @ts-nocheck
import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, GeoJSON, Tooltip } from 'react-leaflet';
import * as topojson from 'topojson-client';

// Import Leaflet CSS
import 'leaflet/dist/leaflet.css';

// Fix for Leaflet marker icons
import L from 'leaflet';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

// Fix for Leaflet marker icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

interface ChoroplethMapProps {
  geoDataUrl: string;
  geoProperty: string;
  zoom: number;
  center: [number, number];
  colorScale: (value: number) => string;
}

interface FeatureProperties {
  [key: string]: string;
}

interface Feature {
  type: string;
  properties: FeatureProperties;
  geometry: any;
}

interface FeatureCollection {
  type: string;
  features: Feature[];
}

const ChoroplethMap: React.FC<ChoroplethMapProps> = ({
  geoDataUrl,
  geoProperty,
  zoom,
  center,
  colorScale,
}) => {
  const [geoData, setGeoData] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        // Fetch TopoJSON data with timeout
        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Request timeout')), 30000)
        );

        const fetchPromise = fetch(geoDataUrl, { signal: controller.signal });
        const response = await Promise.race([fetchPromise, timeoutPromise]);
        
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const geoJson = await response.json();
        
        if (!isMounted) return;

        // Convert TopoJSON to GeoJSON
        const geoData = topojson.feature(geoJson, Object.keys(geoJson.objects)[0]);
        setGeoData(geoData);

        // Log the first feature's properties to see what's available
        if (geoData.features.length > 0) {
          console.log(`Available properties for ${geoDataUrl}:`, Object.keys(geoData.features[0].properties));
        }

        // Generate random data based on the geographic features
        const randomData = geoData.features.map((feature) => {
          const value = Math.floor(Math.random() * 100);
          const propertyValue = feature.properties[geoProperty] || feature.properties.name || 'Unknown';
          return {
            [geoProperty]: propertyValue,
            value: value
          };
        });
        setData(randomData);

        setLoading(false);
      } catch (error) {
        if (isMounted) {
          console.error('Error fetching data:', error);
          setError(error.message);
          setLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [geoDataUrl, geoProperty]);

  const getStyle = (feature) => {
    if (!data) return { fillColor: '#808080', fillOpacity: 0.7, color: 'white', weight: 1 };

    const featureData = data.find((item) => item[geoProperty] === feature.properties[geoProperty]);
    const value = featureData ? featureData.value : 0;
    
    return {
      fillColor: colorScale(value),
      fillOpacity: 0.7,
      color: 'white',
      weight: 1,
    };
  };

  const onEachFeature = (feature, layer) => {
    if (!data) return;

    const featureData = data.find((item) => item[geoProperty] === feature.properties[geoProperty]);
    const value = featureData ? featureData.value : 0;
    const name = feature.properties[geoProperty];

    layer.bindTooltip(
      `<div style="font-weight: bold">${name}</div>
       <div>Value: ${value}</div>`,
      { sticky: true }
    );
  };

  if (error) {
    return (
      <div className="p-4 bg-red-100 text-red-700 rounded">
        Error loading map data: {error}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="p-4 bg-gray-100 text-gray-700 rounded">
        Loading map data...
      </div>
    );
  }

  return (
    <div style={{ height: '600px', width: '100%' }}>
      <MapContainer
        style={{ height: '100%', width: '100%' }}
        zoom={zoom}
        center={center}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        {geoData && (
          <GeoJSON
            data={geoData}
            style={getStyle}
            onEachFeature={onEachFeature}
          />
        )}
      </MapContainer>
    </div>
  );
};

export default ChoroplethMap; 