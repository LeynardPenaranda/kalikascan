// src/data/plantsData.ts

export interface PlantData {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  images: any[]; // You can add require() images here later
}

export const catbaloganPlants: PlantData[] = [
  // Trees
  {
    id: "tree1",
    name: "Mango Tree",
    latitude: 11.771226498077962,
    longitude: 124.88666047093615,
    images: [
      "https://t4.ftcdn.net/jpg/00/14/71/15/360_F_14711535_o3MgCpenxtKxNX5bw3iAzfoUfWBAKLuy.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/e/e3/Mangoes_%28Magnifera_indica%29_from_India.jpg",
    ], // Add your images later
  },
  {
    id: "tree2",
    name: "Acacia Tree",
    latitude: 11.775818896828861,
    longitude: 124.88791412641297,
    images: [
      "https://upd.edu.ph/wp-content/uploads/2019/05/up-acacias.jpg",
      "https://www.ust.edu.ph/wp-content/uploads/2025/02/IMG20250218102939-scaled.jpg",
    ],
  },

  // Plants
  {
    id: "plant1",
    name: "Guava Plant",
    latitude: 11.770793646649244,
    longitude: 124.8831630850443,
    images: ["https://gardenplannerwebsites.azureedge.net/plants/GUA.jpg"],
  },
  {
    id: "plant3",
    name: "Papaya Plant",
    latitude: 11.768314874438365,
    longitude: 124.88659631266127,
    images: [
      "https://cdn.britannica.com/80/98480-050-EF237E5F/Clusters-papayas-farm-Laie-Hawaii-percentages-production.jpg",
    ],
  },
];
