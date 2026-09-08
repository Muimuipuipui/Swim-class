export type Student = {
  id: string;
  name: string;
  programme: 'Private' | 'Swim Sparks';
  classNumber: number;
  parent: string;
  day: string;
  time: string;
  level: string;
  location: string;
  makeup?: boolean;
};

export const STUDENTS: Student[] = [
  // ---- Private Classes ----
  { id: 'oli', name: 'Oli', programme: 'Private', classNumber: 1, parent: 'Aileen', day: 'Saturday', time: '9:00–10:30am', level: 'S1', location: "Amber" },
  { id: 'ella_p', name: 'Ella', programme: 'Private', classNumber: 2, parent: 'Aileen', day: 'Saturday', time: '10:00–10:30am', level: 'F1', location: "Amber" },
  { id: 'anna', name: 'Anna', programme: 'Private', classNumber: 3, parent: 'Matija', day: 'Saturday', time: '5:45–6:45pm', level: 'S5', location: "D'Leedon" },
  { id: 'kaihsu', name: 'Kai Hsu', programme: 'Private', classNumber: 4, parent: 'Fiona', day: 'Saturday', time: '3:45–4:45pm', level: 'S1', location: "D'Leedon" },
  { id: 'kaiyang', name: 'Kai Yang', programme: 'Private', classNumber: 5, parent: 'Fiona', day: 'Saturday', time: '4:45–5:45pm', level: 'S1', location: "D'Leedon" },
  { id: 'oscar', name: 'Oscar', programme: 'Private', classNumber: 5, parent: 'Wang', day: 'Saturday', time: '4:45–5:45pm', level: 'S1', location: "D'Leedon" },
  { id: 'tyler', name: 'Tyler', programme: 'Private', classNumber: 5, parent: 'Sheryl', day: 'Saturday', time: '4:45–5:45pm', level: 'S1', location: "D'Leedon" },
  { id: 'linh', name: 'Linh', programme: 'Private', classNumber: 6, parent: 'Huyen', day: 'Saturday', time: '2:45–3:45pm', level: 'F2', location: "D'Leedon" },
  { id: 'max', name: 'Max', programme: 'Private', classNumber: 7, parent: 'Amelie', day: 'Saturday', time: '6:45–7:45pm', level: 'S5', location: "D'Leedon" },
  { id: 'emma', name: 'Emma', programme: 'Private', classNumber: 8, parent: 'Amanda', day: 'Sunday', time: '4:00–5:00pm', level: 'S1', location: "D'Leedon" },
  { id: 'alyssa', name: 'Alyssa', programme: 'Private', classNumber: 8, parent: 'Amanda', day: 'Sunday', time: '4:00–5:00pm', level: 'S1', location: "D'Leedon" },

  // ---- Swim Sparks (all at Altura Condo) ----
  { id: 'zayden', name: 'Zayden', programme: 'Swim Sparks', classNumber: 1, parent: 'Parent 1', day: 'Sunday', time: '9:00–9:45am', level: 'S1', location: 'Altura Condo' },
  { id: 'zaylynn', name: 'Zaylynn', programme: 'Swim Sparks', classNumber: 1, parent: 'Parent 1', day: 'Sunday', time: '9:00–9:45am', level: 'F2', location: 'Altura Condo' },
  { id: 'ella_ss', name: 'Ella', programme: 'Swim Sparks', classNumber: 1, parent: 'Parent 2', day: 'Sunday', time: '9:00–9:45am', level: 'S1', location: 'Altura Condo' },
  { id: 'evans', name: 'Evans', programme: 'Swim Sparks', classNumber: 1, parent: 'Parent 2', day: 'Sunday', time: '9:00–9:45am', level: 'S1', location: 'Altura Condo' },
  { id: 'anvika', name: 'Anvika', programme: 'Swim Sparks', classNumber: 1, parent: 'Parent 3', day: 'Sunday', time: '9:00–9:45am', level: 'S1', location: 'Altura Condo' },
  { id: 'alexa', name: 'Alexa', programme: 'Swim Sparks', classNumber: 2, parent: 'Parent 4', day: 'Sunday', time: '9:45–10:30am', level: 'F2', location: 'Altura Condo' },
  { id: 'mikayla', name: 'Mikayla', programme: 'Swim Sparks', classNumber: 2, parent: 'Parent 5', day: 'Sunday', time: '9:45–10:30am', level: 'F2', location: 'Altura Condo' },
  { id: 'tingyu', name: 'Ting Yu', programme: 'Swim Sparks', classNumber: 2, parent: 'Parent 6', day: 'Sunday', time: '9:45–10:30am', level: 'F2', location: 'Altura Condo' },
  { id: 'xavier', name: 'Xavier', programme: 'Swim Sparks', classNumber: 2, parent: 'Parent 7', day: 'Sunday', time: '9:45–10:30am', level: 'F1', location: 'Altura Condo' },
  { id: 'darius', name: 'Darius', programme: 'Swim Sparks', classNumber: 2, parent: 'Parent 7', day: 'Sunday', time: '9:45–10:30am', level: 'F1', location: 'Altura Condo' },
  { id: 'ilas', name: 'Ilas', programme: 'Swim Sparks', classNumber: 3, parent: 'Parent 8', day: 'Sunday', time: '10:30–11:15am', level: 'F1', location: 'Altura Condo' },
  { id: 'jayce', name: 'Jayce', programme: 'Swim Sparks', classNumber: 3, parent: 'Parent 9', day: 'Sunday', time: '10:30–11:15am', level: 'F1', location: 'Altura Condo' },
  { id: 'jayne', name: 'Jayne', programme: 'Swim Sparks', classNumber: 3, parent: 'Parent 9', day: 'Sunday', time: '10:30–11:15am', level: 'F1', location: 'Altura Condo' },
  { id: 'torres', name: 'Torres', programme: 'Swim Sparks', classNumber: 4, parent: 'Parent 10', day: 'Sunday', time: '11:15am–12:00pm', level: 'F2', location: 'Altura Condo' },
  { id: 'amelia', name: 'Amelia', programme: 'Swim Sparks', classNumber: 4, parent: 'Parent 11', day: 'Sunday', time: '11:15am–12:00pm', level: 'F2', location: 'Altura Condo' },
  { id: 'aurora', name: 'Aurora', programme: 'Swim Sparks', classNumber: 4, parent: 'Parent 12', day: 'Sunday', time: '11:15am–12:00pm', level: 'F2', location: 'Altura Condo' },
  { id: 'nathaniel', name: 'Nathaniel', programme: 'Swim Sparks', classNumber: 4, parent: 'Parent 13', day: 'Sunday', time: '11:15am–12:00pm', level: 'F1', location: 'Altura Condo' },
  { id: 'youchen', name: 'You Chen', programme: 'Swim Sparks', classNumber: 4, parent: 'Parent 14', day: 'Sunday', time: '11:15am–12:00pm', level: 'F1', location: 'Altura Condo' },
  { id: 'yijun', name: 'Yi Jun', programme: 'Swim Sparks', classNumber: 5, parent: 'Parent 15', day: 'Sunday', time: '12:00–12:45pm', level: 'S1', location: 'Altura Condo' },
  { id: 'yishao', name: 'Yi Shao', programme: 'Swim Sparks', classNumber: 5, parent: 'Parent 15', day: 'Sunday', time: '12:00–12:45pm', level: 'S1', location: 'Altura Condo' },
  { id: 'aleeya', name: 'Aleeya', programme: 'Swim Sparks', classNumber: 5, parent: 'Parent 16', day: 'Sunday', time: '12:00–12:45pm', level: 'S1', location: 'Altura Condo' },
];