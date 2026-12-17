const imageUrl = (photoId, width = 1400) =>
  `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=${width}&q=85`;

export const campusImages = {
  main: imageUrl("photo-1562774053-701939374585", 1800),
  campus: imageUrl("photo-1523580846011-d3a5bc25702b"),
  academic: imageUrl("photo-1541339907198-e08756dedf3f"),
  detailFallback: imageUrl("photo-1564981797816-1043664bf78d"),
};
