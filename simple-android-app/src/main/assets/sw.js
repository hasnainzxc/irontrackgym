const CACHE_NAME = 'irontrack-v1';
const urlsToCache = [
  '/',
  '/index.html',
  '/assets/index-CuJRKEkW.css',
  '/assets/index-DxURAUpV.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('Opened cache');
        return cache.addAll(urlsToCache);
      })
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        // Return cached version if available
        if (response) {
          return response;
        }
        
        // Clone the request since we'll use it twice
        const fetchRequest = event.request.clone();

        return fetch(fetchRequest).then(
          (response) => {
            // Check if we received a valid response
            if(!response || response.status !== 200 || response.type !== 'basic') {
              return response;
            }

            // IMPORTANT: Clone the response. A response is a stream
            // and because we want the browser to consume the response
            // as well as the cache consuming the response, we need
            // to clone it so we have two streams.
            const responseToCache = response.clone();

            caches.open(CACHE_NAME)
              .then((cache) => {
                cache.put(event.request, responseToCache);
              });

            return response;
          }
        );
      })
  );
});

// Background sync for data synchronization
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-data') {
    event.waitUntil(syncData());
  }
});

async function syncData() {
  try {
    // Get pending offline operations from indexedDB
    const offlineOperations = await getPendingOperations();
    
    for (const operation of offlineOperations) {
      try {
        // Attempt to sync each operation
        await syncOperation(operation);
        // Remove successful operations from queue
        await removeFromQueue(operation.id);
      } catch (error) {
        console.error('Sync failed for operation:', operation, error);
        // Keep failed operations in queue for retry
      }
    }
  } catch (error) {
    console.error('Background sync failed:', error);
  }
}

// Placeholder functions - will be implemented with actual IndexedDB
async function getPendingOperations() {
  // This will be implemented with actual IndexedDB
  return [];
}

async function syncOperation(operation) {
  // This will be implemented with actual API calls
  return Promise.resolve();
}

async function removeFromQueue(id) {
  // This will be implemented with actual IndexedDB
  return Promise.resolve();
}