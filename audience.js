'use strict';
// Keep the existing read-only room, public media URLs and reconnect/polling.
StadiumSpotlight.setMediaResolver(path =>
  typeof path === 'string' && /^\/media\/[a-f0-9]{64}$/.test(path) ? endpoint(path) : '');
connect('/broadcast', () => StadiumSpotlight.render({rev: revision, state: S}));
