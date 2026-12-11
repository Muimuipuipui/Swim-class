export type Student = {
  id: string;
  name: string;
  programme: 'Private' | 'Group';
  classNumber: number;
  parent: string;
  day: string;
  time: string;
  level: string;
  location: string;
  makeup?: boolean;
};

export const STUDENTS: Student[] = [
  { id: 'oli', name: 'Oli', programme: 'Private', classNumber: 1, parent: 'Aileen', day: 'Saturday', time: '9:00–10:30am', level: 'S1', location: "Amber" },
];