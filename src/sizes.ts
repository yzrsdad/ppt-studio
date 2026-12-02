export const sizes = {
  "16:9": [13.3333, 7.5],
  "4:3": [10, 7.5],
  "1:1": [7.5, 7.5],
  "9:16": [7.5, 13.3333],
  "3:4": [7.5, 10],
} as const;
export const slideSize = (project) =>
  project.importedSize || sizes[project.ratio] || sizes["16:9"];
export const isTall = (project) =>
  slideSize(project)[0] < slideSize(project)[1];
