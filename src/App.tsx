// @ts-nocheck
import { useState, useEffect } from 'react';
import MapPage from './components/maps/MapPage';
import ClaudeMap from './components/maps/ClaudeMap';
import { QueryClient, QueryClientProvider } from 'react-query';

const queryClient = new QueryClient();

export default function MastersDraftPool() {
  return (
<QueryClientProvider client={queryClient}>
      <ClaudeMap />
      </QueryClientProvider>
  );
}
