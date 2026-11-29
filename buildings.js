/*
  Campus data for Campus Wayfinder.

  buildings: keyed by a unique id. Each building has:
    name         display name
    type         category used for filters (Entrance, Study, Food, ...)
    position     { x, y } on the 800 x 520 map
    hours        { open, close } in 24h clock; use 0 and 24 for always open
    description  one-line summary
    facilities   list of services or features
    accessibility { stepFree, lift, accessibleToilet } booleans
    floors       list of { level, label, rooms: [{ code, name }] }

  edges: walkways between two buildings. Each has:
    from, to     building ids
    metres       walking distance
    stairs       true if the walkway uses stairs
*/
const CAMPUS = {
  buildings: {
    gate: {
      name: "Main Gate",
      type: "Entrance",
      position: { x: 90, y: 470 },
      hours: { open: 0, close: 24 },
      description: "Main vehicle and pedestrian entry.",
      facilities: ["Security desk", "Visitor pass counter"],
      accessibility: { stepFree: true, lift: false, accessibleToilet: false },
      floors: []
    },
    parking: {
      name: "Parking",
      type: "Parking",
      position: { x: 90, y: 320 },
      hours: { open: 0, close: 24 },
      description: "Two-wheeler and car parking.",
      facilities: ["Covered two-wheeler stands"],
      accessibility: { stepFree: true, lift: false, accessibleToilet: false },
      floors: []
    },
    admin: {
      name: "Administration Block",
      type: "Office",
      position: { x: 230, y: 390 },
      hours: { open: 9, close: 17 },
      description: "Admissions, fees and accounts.",
      facilities: ["Fee counter", "Document verification"],
      accessibility: { stepFree: true, lift: true, accessibleToilet: true },
      floors: [
        {
          level: 0,
          label: "Ground floor",
          rooms: [
            { code: "A-01", name: "Admissions" },
            { code: "A-02", name: "Accounts" }
          ]
        },
        {
          level: 1,
          label: "First floor",
          rooms: [{ code: "A-101", name: "Principal's office" }]
        }
      ]
    },
    lib: {
      name: "Central Library",
      type: "Study",
      position: { x: 360, y: 300 },
      hours: { open: 8, close: 21 },
      description: "Reading halls, journals and issue desk.",
      facilities: ["Issue desk", "Photocopy service", "Wi-Fi reading room"],
      accessibility: { stepFree: true, lift: true, accessibleToilet: true },
      floors: [
        {
          level: 0,
          label: "Ground floor",
          rooms: [{ code: "L-G1", name: "Issue desk" }]
        },
        {
          level: 2,
          label: "Level 2",
          rooms: [{ code: "L-201", name: "Reading hall" }]
        }
      ]
    },
    canteen: {
      name: "Canteen",
      type: "Food",
      position: { x: 420, y: 430 },
      hours: { open: 8, close: 18 },
      description: "Lunch counter and snacks.",
      facilities: ["Lunch counter", "Vegetarian menu"],
      accessibility: { stepFree: true, lift: false, accessibleToilet: false },
      floors: []
    },
    cs: {
      name: "Computer Science",
      type: "Academic",
      position: { x: 500, y: 240 },
      hours: { open: 9, close: 18 },
      description: "Department of Computer Science.",
      facilities: ["Faculty cabins", "Project lab"],
      accessibility: { stepFree: true, lift: true, accessibleToilet: false },
      floors: [
        {
          level: 3,
          label: "Level 3",
          rooms: [{ code: "CS-301", name: "Faculty cabins" }]
        }
      ]
    },
    lab: {
      name: "Computing Lab",
      type: "Lab",
      position: { x: 640, y: 130 },
      hours: { open: 9, close: 17 },
      description: "Computer labs for practicals.",
      facilities: ["Lab 2 open to students", "Printing desk"],
      accessibility: { stepFree: true, lift: false, accessibleToilet: false },
      floors: [
        {
          level: 0,
          label: "Ground floor",
          rooms: [{ code: "CL-02", name: "Lab 2" }]
        }
      ]
    },
    science: {
      name: "Science Block",
      type: "Academic",
      position: { x: 330, y: 130 },
      hours: { open: 9, close: 17 },
      description: "Physics and chemistry laboratories.",
      facilities: ["Chemistry store"],
      accessibility: { stepFree: true, lift: false, accessibleToilet: true },
      floors: [
        {
          level: 0,
          label: "Ground floor",
          rooms: [{ code: "S-G1", name: "Physics lab" }]
        },
        {
          level: 1,
          label: "First floor",
          rooms: [{ code: "S-101", name: "Chemistry lab" }]
        }
      ]
    },
    hostel: {
      name: "Hostel",
      type: "Residence",
      position: { x: 130, y: 160 },
      hours: { open: 0, close: 24 },
      description: "Student residence and warden office.",
      facilities: ["Warden office", "Laundry"],
      accessibility: { stepFree: false, lift: false, accessibleToilet: false },
      floors: []
    },
    aud: {
      name: "Auditorium",
      type: "Events",
      position: { x: 630, y: 360 },
      hours: { open: 9, close: 21 },
      description: "Seminar and events hall.",
      facilities: ["Seating for 300", "Projector and sound system"],
      accessibility: { stepFree: true, lift: false, accessibleToilet: true },
      floors: []
    },
    sports: {
      name: "Sports Ground",
      type: "Recreation",
      position: { x: 700, y: 460 },
      hours: { open: 6, close: 20 },
      description: "Court and running track.",
      facilities: ["Basketball court", "400 m track"],
      accessibility: { stepFree: true, lift: false, accessibleToilet: false },
      floors: []
    }
  },

  edges: [
    { from: "gate",    to: "parking", metres: 160, stairs: false },
    { from: "gate",    to: "admin",   metres: 190, stairs: false },
    { from: "parking", to: "admin",   metres: 160, stairs: false },
    { from: "parking", to: "hostel",  metres: 230, stairs: false },
    { from: "admin",   to: "lib",     metres: 150, stairs: false },
    { from: "admin",   to: "canteen", metres: 200, stairs: false },
    { from: "lib",     to: "canteen", metres: 130, stairs: false },
    { from: "lib",     to: "science", metres: 200, stairs: false },
    { from: "lib",     to: "cs",      metres: 190, stairs: true  }, // footbridge with stairs
    { from: "canteen", to: "aud",     metres: 230, stairs: false },
    { from: "cs",      to: "lab",     metres: 180, stairs: false },
    { from: "cs",      to: "aud",     metres: 210, stairs: false },
    { from: "science", to: "lab",     metres: 330, stairs: false },
    { from: "science", to: "hostel",  metres: 230, stairs: false },
    { from: "aud",     to: "sports",  metres: 190, stairs: false }
  ]
};
