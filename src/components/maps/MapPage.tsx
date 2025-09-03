import React, { useState } from 'react';
import ChoroplethMap from './ChoroplethMap';

const MapPage: React.FC = () => {
  const [selectedLevel, setSelectedLevel] = useState<'states' | 'counties' | 'zips'>('states');
  const [refreshKey, setRefreshKey] = useState(0);

  const getMapConfig = () => {
    switch (selectedLevel) {
      case 'states':
        return {
          geoDataUrl: 'https://jlinenthal.github.io/static/states.topojson',
          geoProperty: 'NAME',
          zoom: 4,
          center: [37.8, -96] as [number, number],
        };
      case 'counties':
        return {
          geoDataUrl: 'https://jlinenthal.github.io/static/counties.topojson',
          geoProperty: 'NAME',
          zoom: 6,
          center: [37.8, -96] as [number, number],
        };
      case 'zips':
        return {
          geoDataUrl: 'https://jlinenthal.github.io/static/zips.topojson',
          geoProperty: 'NAME20',
          zoom: 8,
          center: [37.8, -96] as [number, number],
        };
    }
  };

  const colorScale = (value: number) => {
    // Example color scale - adjust based on your data range
    if (value === 0) return '#808080';
    if (value < 20) return '#ffeda0';
    if (value < 40) return '#feb24c';
    if (value < 60) return '#f03b20';
    if (value < 80) return '#bd0026';
    return '#800026';
  };

  const config = getMapConfig();

  return (
    <div className="p-4">
      <div className="mb-4">
        <h2 className="text-2xl font-bold mb-2">Geographic Data Visualization</h2>
        <div className="flex space-x-4 items-center">
          <div className="flex space-x-4">
            <button
              className={`px-4 py-2 rounded ${
                selectedLevel === 'states' ? 'bg-green-600 text-white' : 'bg-gray-200'
              }`}
              onClick={() => setSelectedLevel('states')}
            >
              States
            </button>
            <button
              className={`px-4 py-2 rounded ${
                selectedLevel === 'counties' ? 'bg-green-600 text-white' : 'bg-gray-200'
              }`}
              onClick={() => setSelectedLevel('counties')}
            >
              Counties
            </button>
            <button
              className={`px-4 py-2 rounded ${
                selectedLevel === 'zips' ? 'bg-green-600 text-white' : 'bg-gray-200'
              }`}
              onClick={() => setSelectedLevel('zips')}
            >
              ZIP Codes
            </button>
          </div>
          <button
            className="ml-4 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            onClick={() => setRefreshKey(prev => prev + 1)}
          >
            Generate New Data
          </button>
        </div>
      </div>

      <ChoroplethMap
        key={refreshKey}
        geoDataUrl={config.geoDataUrl}
        geoProperty={config.geoProperty}
        zoom={config.zoom}
        center={config.center}
        colorScale={colorScale}
      />
    </div>
  );
};

export default MapPage; 