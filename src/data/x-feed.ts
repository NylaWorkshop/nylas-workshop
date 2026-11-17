export const xProfile = {
  handle: "NylaKatsuki",
  name: "Nyla",
  url: "https://x.com/NylaKatsuki",
  avatar: "/x/avatar.jpg",
};

export type XPost = {
  id: string;
  text: string;
  createdAt: string;
  image?: string;
};

export const xPosts: XPost[] = [
  {
    id: "2122651651647643770",
    text: "Good morning, y'all! 🐱☕️\nHere I am ~ another year older, but just as fabulous as ever. How is your day going? I hope you’ve had a good start to the week. 🖤",
    createdAt: "2026-11-17T11:22:45Z",
    image: "/x/2122651651647643770.jpg",
  },
  {
    id: "2122107116601446659",
    text: "🐱🎉🎂",
    createdAt: "2026-11-15T23:18:58Z",
    image: "/x/2122107116601446659.jpg",
  },
  {
    id: "2121635886760689823",
    text: "Winter ready! - Tsuki🦊🤍",
    createdAt: "2026-11-14T16:06:28Z",
    image: "/x/2121635886760689823.jpg",
  },
  {
    id: "2121586655765164494",
    text: "Winter ready! - Elowen 🍂💚",
    createdAt: "2026-11-14T12:50:50Z",
    image: "/x/2121586655765164494.jpg",
  },
  {
    id: "2121317925436960876",
    text: "Outlaw forever - Tsuki 🦊🤍",
    createdAt: "2026-11-13T19:03:00Z",
    image: "/x/2121317925436960876.jpg",
  },
  {
    id: "2121302322726789608",
    text: "Outlaw forever - Nyla 🐱🖤",
    createdAt: "2026-11-13T18:01:00Z",
    image: "/x/2121302322726789608.jpg",
  },
];
