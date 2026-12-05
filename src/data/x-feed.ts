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
    id: "2129155340096938156",
    text: "Happy #Caturday, y’all! 🐱✨\nThere will be plenty of content throughout the day today—lots of announcements that I hope you’ll enjoy ~🖤",
    createdAt: "2026-12-05T10:06:05Z",
    image: "/x/2129155340096938156.jpg",
  },
  {
    id: "2128988524720328731",
    text: "Happy Foxy Friday, everyone!🦊✨\nMe, arriving late? Nah! What nonsense you’re talking!🖤",
    createdAt: "2026-12-04T23:03:13Z",
    image: "/x/2128988524720328731.jpg",
  },
  {
    id: "2128776560119349673",
    text: "Good morning, y'all!🐱☕️\nHow are you all doing? It’s Friday—finally! Do you have any interesting plans for the weekend? I think I’ll be playing Monster Hunter Wilds on the Switch 2. I can’t wait! 🖤",
    createdAt: "2026-12-04T09:00:57Z",
    image: "/x/2128776560119349673.jpg",
  },
  {
    id: "2128517078160191878",
    text: "Tsuki's after work ~ 🦊🤍",
    createdAt: "2026-12-03T15:49:52Z",
    image: "/x/2128517078160191878.jpg",
  },
  {
    id: "2128500825597046797",
    text: "Nyla's after work ~🐱🖤",
    createdAt: "2026-12-03T14:45:17Z",
    image: "/x/2128500825597046797.jpg",
  },
  {
    id: "2128487380047024350",
    text: "Elowen's after work ~ 🍂💚",
    createdAt: "2026-12-03T13:51:51Z",
    image: "/x/2128487380047024350.jpg",
  },
];
