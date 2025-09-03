//@ts-nocheck
import React, { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, GeoJSON, LayersControl, ZoomControl, useMap } from 'react-leaflet';
import * as topojson from 'topojson-client';
import * as d3 from 'd3';
import { useQuery, QueryClient, QueryClientProvider } from 'react-query';

const { BaseLayer } = LayersControl;

// Create a QueryClient instance
const queryClient = new QueryClient();
// Add this UI component outside of the MapContainer
function LevelSelector({ currentLevel, setCurrentLevel, isLoading }) {
    return (
      <div className="flex space-x-2">
        <button 
          className={`px-4 py-2 rounded-md ${currentLevel === 'states' 
            ? 'bg-blue-500 text-white' 
            : 'bg-gray-200'}`}
          onClick={() => setCurrentLevel('states')}
          disabled={isLoading}
        >
          States
        </button>
        <button 
          className={`px-4 py-2 rounded-md ${currentLevel === 'counties' 
            ? 'bg-blue-500 text-white' 
            : 'bg-gray-200'}`}
          onClick={() => setCurrentLevel('counties')}
          disabled={isLoading}
        >
          Counties
        </button>
        <button 
          className={`px-4 py-2 rounded-md ${currentLevel === 'zips' 
            ? 'bg-blue-500 text-white' 
            : 'bg-gray-200'}`}
          onClick={() => setCurrentLevel('zips')}
          disabled={isLoading}
        >
          ZIP Codes
        </button>
      </div>
    );
  }



// Define API fetching functions outside the component
const fetchTopoJson = async (level) => {
  const response = await fetch(`https://jlinenthal.github.io/static/${level}.topojson`);
  if (!response.ok) throw new Error(`Failed to fetch ${level} data`);
  const topoData = await response.json();
  console.log(level);
  console.log(topoData);
  // Convert TopoJSON to GeoJSON
  const featureCollection = topojson.feature(
    topoData, 
    topoData.objects[level === 'states' ? 'cb_2023_us_state_500k' : level === 'counties' ? 'cb_2023_us_county_500k' : 'cb_2020_us_zcta520_500k']
  );
  
  return featureCollection;
};

// Function to generate random data based on geometry features
// Function to generate random data based on geometry features with optional coverage percentage
const generateRandomData = (geoData, level, coverage = 100) => {
    if (!geoData) return [];
    if(level === 'zips') coverage = 20;
    // Get all features
    const features = geoData.features;
    
    // Determine how many features should have data
    const dataCount = Math.ceil(features.length * (coverage / 100));
    
    // Create an array of indices and shuffle it
    const indices = Array.from({ length: features.length }, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]]; // Swap
    }
    
    // Select the indices to include
    const includedIndices = new Set(indices.slice(0, dataCount));
    
    // Generate data only for selected features
    return features
      .filter((_, index) => includedIndices.has(index))
      .map(feature => {
        const id = feature.properties.GEOID || feature.id;
        const name = feature.properties.NAME || id;
        let min = 0, max = 100;
        
        if (level === 'states') {
          min = 20; max = 80;
        } else if (level === 'counties') {
          min = 10; max = 90;
        } else {
          min = 0; max = 100;
        }
        
        return {
          id,
          name,
          value: Math.random() * (max - min) + min,
          additionalData: {
            population: Math.floor(Math.random() * 10000000),
            growthRate: (Math.random() * 10 - 2).toFixed(2),
            unemployment: (Math.random() * 15).toFixed(1),
            income: Math.floor(Math.random() * 100000),
          }
        };
      });
  };

// Main export with QueryClientProvider
export default function ChoroplethMap() {
  return (
    <QueryClientProvider client={queryClient}>
      <ChoroplethMapContent />
    </QueryClientProvider>
  );
}

// Main component implementation
function ChoroplethMapContent() {
  const [currentLevel, setCurrentLevel] = useState('states');
  const [randomData, setRandomData] = useState([]);
  const geoJsonLayerRef = useRef(null);
  const [renderKeys, setRenderKeys] = useState({
    states: 0,
    counties: 0,
    zips: 0
  });
  const [hoveredRegion, setHoveredRegion] = useState(null);
  const [selectedRegion, setSelectedRegion] = useState(null);
  const filterGeoJsonByData = (geoJson) => {
    if (!geoJson || !randomData.length) return null;
    
    // Create a set of IDs for quick lookup
    const dataIds = new Set(randomData.map(d => d.id));
    
    // Create a new GeoJSON object with only features that have data
    return {
      ...geoJson,
      features: geoJson.features.filter(feature => 
        dataIds.has(feature.properties.GEOID || feature.id)
      )
    };
  };
  
  // States data query - always loaded
  const { 
    data: statesData,
    isLoading: isLoadingStates,
    error: statesError
  } = useQuery('statesGeoJson', () => fetchTopoJson('states'), {
    staleTime: Infinity, // Never need to refetch during session
    onSuccess: (data) => {
      // Generate random data when states data is loaded
      if (!randomData.length) {
        setRandomData(generateRandomData(data, 'states'));
      }
    }
  });

  // Counties data query - only enabled when needed
  const { 
    data: countiesData,
    isLoading: isLoadingCounties,
    error: countiesError
  } = useQuery('countiesGeoJson', () => fetchTopoJson('counties'), {
    staleTime: Infinity,
    enabled: currentLevel === 'counties' || currentLevel === 'zips',
    retry: 1,
    onSuccess: (data) => {
      if (currentLevel === 'counties') {
        setRandomData(generateRandomData(data, 'counties'));
      }
    }
  });

  // ZIP codes data query - only enabled when needed
  const { 
    data: zipsData,
    isLoading: isLoadingZips,
    error: zipsError
  } = useQuery('zipsGeoJson', () => fetchTopoJson('zips'), {
    staleTime: Infinity,
    enabled: currentLevel === 'zips',
    retry: 1,
    onSuccess: (data) => {
      if (currentLevel === 'zips') {
        setRandomData(generateRandomData(data, 'zips'));
      }
    }
  });

  // Create color scale based on random data
  const colorScale = React.useMemo(() => {
    if (!randomData.length) return null;
    
    const values = randomData.map(d => d.value);
    return d3.scaleSequential()
      .domain([Math.min(...values), Math.max(...values)])
      .interpolator(d3.interpolateViridis);
  }, [randomData]);

  // Get color for a region based on its ID
  const getColor = (id) => {
    if (!colorScale) return '#cccccc';
    
    const dataPoint = randomData.find(d => d.id === id);
    return dataPoint ? colorScale(dataPoint.value) : '#cccccc';
  };

  // Style function for the GeoJSON layer
  const style = (feature) => {
    return {
      fillColor: getColor(feature.properties.GEOID || feature.id),
      weight: 1,
      opacity: 1,
      color: 'white',
      fillOpacity: 0.7
    };
  };

  // Event handlers for highlighting regions
  const highlightFeature = (e) => {
    const layer = e.target;
    layer.setStyle({
      weight: 2,
      color: '#666',
      fillOpacity: 0.9
    });
  };

  const resetHighlight = (e) => {
    // Only reset if this isn't the currently selected region
    const featureId = e.target.feature.properties.GEOID || e.target.feature.id;
    const isSelected = selectedRegion && selectedRegion.id === featureId;
    
    if (!isSelected) {
      const layer = e.target;
      layer.setStyle({
        weight: 1,
        opacity: 1,
        color: 'white',
        fillOpacity: 0.7,
        fillColor: getColor(featureId)
      });
    }
  };

  // Add these event handlers to each feature
  // Update the onEachFeature function
  const onEachFeature = (feature, layer) => {
    const id = feature.properties.GEOID || feature.id;
    
    layer.on({
      mouseover: (e) => {
        const dataPoint = randomData.find(d => d.id === id);
        if (dataPoint) {
          setHoveredRegion(dataPoint);
          highlightFeature(e);
        }
      },
      mouseout: (e) => {
        console.log('mouseout');
        console.log(e);
        setHoveredRegion(null);
        resetHighlight(e);
      },
      click: (e) => {
        const dataPoint = randomData.find(d => d.id === id);
        if (dataPoint) {
          setSelectedRegion(dataPoint);
          // Keep highlight when selected
          highlightFeature(e);
        }
      }
    });
  };

  // Create a legend component
  const legendItems = () => {
  if (!colorScale || !randomData.length) return null;
  
  const values = randomData.map(d => d.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const steps = 5;
  const items = [];
  
  for (let i = 0; i < steps; i++) {
    const value = min + (max - min) * i / (steps - 1);
    items.push(
      <div key={i} className="flex items-center text-sm">
        <div 
          className="w-6 h-6 mr-2"
          style={{ backgroundColor: colorScale(value) }}
        ></div>
        {value.toFixed(1)}
      </div>
    );
  }
  
  return items;
};

// Create hover info component (simple)
function HoverInfo({ region }) {
    if (!region) return null;
    
    return (
      <div className="bg-white p-3 rounded-md shadow-md max-w-xs">
        <h4 className="font-bold">{region.name}</h4>
        <p>Value: {region.value.toFixed(1)}</p>
      </div>
    );
  }
  
  // Create detailed data table component
  function DetailedDataTable({ region, onClose }) {
    if (!region) return null;
    
    return (
      <div className="bg-white p-4 rounded-md shadow-md w-full">
        <div className="flex justify-between items-center mb-3">
          <h3 className="text-lg font-bold">{region.name}</h3>
          <button 
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
          >
            ✕
          </button>
        </div>
        
        <table className="w-full">
          <thead>
            <tr className="border-b">
              <th className="py-2 text-left">Metric</th>
              <th className="py-2 text-left">Value</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="py-2">Primary Value</td>
              <td className="py-2">{region.value.toFixed(1)}</td>
            </tr>
            <tr>
              <td className="py-2">Population</td>
              <td className="py-2">{region.additionalData?.population || 'N/A'}</td>
            </tr>
            <tr>
              <td className="py-2">Growth Rate</td>
              <td className="py-2">{region.additionalData?.growthRate || 'N/A'}%</td>
            </tr>
            <tr>
              <td className="py-2">Unemployment</td>
              <td className="py-2">{region.additionalData?.unemployment || 'N/A'}%</td>
            </tr>
            <tr>
              <td className="py-2">Median Income</td>
              <td className="py-2">${region.additionalData?.income?.toLocaleString() || 'N/A'}</td>
            </tr>
          </tbody>
        </table>
      </div>
    );
  }
useEffect(() => {
    setRenderKeys(prev => ({
      ...prev,
      [currentLevel]: prev[currentLevel] + 1
    }));
  }, [randomData, currentLevel]);

useEffect(() => {
    geoJsonLayerRef.current = null;
  }, [currentLevel]);

useEffect(() => {
    if (currentLevel === 'states' && statesData) {
      setRandomData(generateRandomData(statesData, 'states'));
    } else if (currentLevel === 'counties' && countiesData) {
      setRandomData(generateRandomData(countiesData, 'counties'));
    } else if (currentLevel === 'zips' && zipsData) {
      setRandomData(generateRandomData(zipsData, 'zips'));
    }
  }, [currentLevel, statesData, countiesData, zipsData]);

  // Add a handler for regenerating data
  const handleRegenerateData = () => {
    if (currentLevel === 'states' && statesData) {
      setRandomData(generateRandomData(statesData, 'states'));
    } else if (currentLevel === 'counties' && countiesData) {
      setRandomData(generateRandomData(countiesData, 'counties'));
    } else if (currentLevel === 'zips' && zipsData) {
      setRandomData(generateRandomData(zipsData, 'zips'));
    }
  };

  // Show appropriate loading states
  const isLoading = 
    isLoadingStates || 
    (currentLevel === 'counties' && isLoadingCounties) || 
    (currentLevel === 'zips' && isLoadingZips);

  // Combine all errors
  const error = statesError || 
    (currentLevel === 'counties' && countiesError) || 
    (currentLevel === 'zips' && zipsError);

    return (
        <div className="h-screen w-full flex flex-col p-4 relative">
          {error && (
            <div className="bg-red-100 p-4 text-red-700 mb-4">
              Error: {error.message}
            </div>
          )}
          
          {/* Add a header section for the selector */}
          <div className="mb-4">
            <h2 className="text-xl font-bold mb-2">Choropleth Map</h2>
            <LevelSelector 
              currentLevel={currentLevel} 
              setCurrentLevel={setCurrentLevel}
              isLoading={isLoading}
            />
          </div>
          
          {/* Make the map take a fixed height instead of 100% */}
          <div className="relative flex-grow" style={{ height: "calc(100vh - 120px)" }}>
            <MapContainer 
              center={[39.8283, -98.5795]} 
              zoom={4} 
              style={{ height: '100%', width: '100%' }}
              zoomControl={false}
            >
              {/* Map content remains the same */}
              <ZoomControl position="topright" />
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              />
              
              {/* Display the appropriate layer based on selected level */}
              {currentLevel === 'states' && statesData && (
                <GeoJSON 
                  key={`states-${renderKeys.states}`}
                  ref={geoJsonLayerRef}
                  data={filterGeoJsonByData(statesData)} 
                  style={style}
                  onEachFeature={onEachFeature}
                />
              )}
              
              {/* Other layers remain the same */}
              {currentLevel === 'counties' && countiesData && (
                <GeoJSON 
                  key={`counties-${renderKeys.counties}`}
                  data={filterGeoJsonByData(countiesData)} 
                  style={style}
                  onEachFeature={onEachFeature}
                />
              )}
              
              {currentLevel === 'zips' && zipsData && (
                <GeoJSON 
                  key={`zips-${renderKeys.zips}`}
                  data={filterGeoJsonByData(zipsData)} 
                  style={style}
                  onEachFeature={onEachFeature}
                />
              )}
              
              {/* Move the legend outside of the map */}
            </MapContainer>
            
            {/* Hover info (appears in corner of map) */}
      {/* Hover info (appears in corner of map) */}
{hoveredRegion && (
  <div className="absolute top-4 right-4 z-[1000]">
    <HoverInfo region={hoveredRegion} />
  </div>
)}
      
      {/* Legend stays at the bottom */}
{colorScale && randomData.length > 0 && (
  <div className="absolute bottom-4 right-4 bg-white p-4 rounded-md shadow-md z-50">
    <h4 className="text-sm font-bold mb-2">Legend</h4>
    {legendItems()}
    <button 
      className="mt-2 bg-blue-500 text-white py-1 px-2 rounded text-xs"
      onClick={handleRegenerateData}
    >
      Regenerate Random Data
    </button>
  </div>
)}
          </div>
          {/* External data panel (only visible when a region is selected) */}
    {selectedRegion && (
      <div className="w-96">
        <DetailedDataTable 
          region={selectedRegion} 
          onClose={() => setSelectedRegion(null)} 
        />
      </div>
    )}
          {isLoading && (
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-white p-4 rounded-md shadow-lg z-50">
              <div className="text-center">
                Loading {currentLevel === 'states' ? 'data' : currentLevel}...
              </div>
            </div>
          )}
        </div>
      );
}