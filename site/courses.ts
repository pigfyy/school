/* The course catalog. The landing page and every week's course/week switcher are built from this.
   To add a week: add { id: "wNN", title, dates, posted: true } to its course and create site/<course>/wNN/.
   An id that isn't wNN (cse332's "midterm") is an extra page: the landing page lists it by title, not as a week. */
export type Week = { id: string; title?: string; dates: string; posted?: boolean };
/* home, pages and ed are where the course's current facts live; tools/live.ts reads them. pages: the course-site
   pages with dates and logistics (calendar, tasks, exams). ed: the course's Ed Discussion id (edstem.org/us/courses/<ed>). */
export type Course = {
  id: string; short: string; name: string; title: string; home: string; pages: string[]; ed: number; weeks: Week[];
};
export type Catalog = { term: string; courses: Course[] };

export const COURSES: Catalog = {
  term: "Autumn 2026",
  courses: [
    {
      id: "cse331", short: "331", name: "CSE 331", title: "Software Design and Implementation",
      home: "https://courses.cs.washington.edu/courses/cse331/26au/",
      pages: ["calendar/calendar.html", "exams/"],
      ed: 107127,
      weeks: [
        { id: "w01", title: "Assertions and specifications", dates: "Sep 30 – Oct 2", posted: true },
        { id: "w02", title: "Batch programs and their users", dates: "Oct 5 – Oct 9", posted: true },
        { id: "w03", title: "Error handling and Floyd-Hoare logic", dates: "Oct 12 – Oct 16", posted: true },
        { id: "w04", title: "Programs on the web, data abstraction", dates: "Oct 19 – Oct 23", posted: true },
        { id: "w05", title: "JavaScript in the page, exceptions, subtyping", dates: "Oct 26 – Oct 30", posted: true },
        { id: "w06", title: "Frontends, equality, generics", dates: "Nov 2 – Nov 6", posted: true },
        { id: "midterm", title: "Midterm practice", dates: "Midterm Fri Nov 13", posted: true },
        { id: "w07", title: "Persistent data, equals", dates: "Nov 9 – Nov 13", posted: true },
        { id: "w08", dates: "Nov 16 – Nov 20" },
        { id: "w09", dates: "Nov 23 – Nov 27" },
        { id: "w10", dates: "Nov 30 – Dec 4" },
      ],
    },
    {
      id: "cse332", short: "332", name: "CSE 332", title: "Data Structures and Parallelism",
      home: "https://courses.cs.washington.edu/courses/cse332/26au/",
      pages: ["calendar.html", "tasks.html", "exams.html"],
      ed: 107515,
      weeks: [
        { id: "w01", title: "ADTs, queues & stacks · algorithm analysis", dates: "Sep 30 – Oct 2", posted: true },
        { id: "w02", title: "Growth, compared", dates: "Oct 5 – Oct 9", posted: true },
        { id: "w03", title: "Recurrences and search trees", dates: "Oct 12 – Oct 16", posted: true },
        { id: "w04", title: "AVL trees and hashing", dates: "Oct 19 – Oct 23", posted: true },
        { id: "w05", title: "Sorting", dates: "Oct 26 – Oct 30", posted: true },
        { id: "w06", title: "Graphs: BFS, DFS, Dijkstra's", dates: "Nov 2 – Nov 6", posted: true },
        { id: "midterm", title: "Practice midterms", dates: "Midterm Mon Nov 9", posted: true },
        { id: "w07", title: "Minimum spanning trees", dates: "Nov 9 – Nov 13", posted: true },
        { id: "w08", title: "Parallelism: ForkJoin, prefix", dates: "Nov 16 – Nov 20", posted: true },
        { id: "w09", dates: "Nov 23 – Nov 27" },
        { id: "w10", dates: "Nov 30 – Dec 4" },
        { id: "final", title: "Practice finals", dates: "Final Thu Dec 17", posted: true },
      ],
    },
  ],
};
declare global { var COURSES: Catalog }
globalThis.COURSES = COURSES;
