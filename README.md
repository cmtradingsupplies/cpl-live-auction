# CPL Live Auction

The Captain’s Premiere League player auction has a mobile operator room and a separate, read-only projector view. Open the site, create one auction, save the private operator link, and share only the audience link with viewers. Both links belong to the same room.

GitHub Pages serves these screens. Live auction state is saved by the separate CPL service. This repository contains only website assets, not auction data, operator keys, or CM Trading files.

## Release order for the roster update

The operator's add/delete actions require the matching CPL backend release on the existing hosted service. GitHub Pages cannot update that service.

1. When no auction is running, download a JSON backup from the operator's **Settings & backup**. Keep it private.
2. Publish the matching CPL backend release first to the current Site, retaining its database binding. Do not create a replacement Site, reset any room, or import a backup as part of deployment.
3. Merge the frontend branch into `main` to publish GitHub Pages. Watch **Actions → pages build and deployment**, then refresh the existing operator and audience links. Check the new controls in a separate practice room.

Base categories use the registered base price, not the current or final bid. The server prevents deletion of players who have appeared in a lot and teams with any bid history, including undone bids. The updated backend retains these deletion checks through future resets. It cannot reconstruct history cleared before this release. Four teams display together on the audience; additional purses rotate in groups of four.
