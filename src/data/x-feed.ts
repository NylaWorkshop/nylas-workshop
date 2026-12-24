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
    id: "2136206549122953479",
    text: "Remember that a book is always a good Christmas gift!✨",
    createdAt: "2026-12-24T21:05:04Z",
    image: "/x/2136206549122953479.jpg",
  },
  {
    id: "2136095998070198292",
    text: "Good afternoon and merry xmas, y’all! 🐱✨🖤",
    createdAt: "2026-12-24T13:45:47Z",
    image: "/x/2136095998070198292.jpg",
  },
  {
    id: "2135670082906784169",
    text: "Good morning, y’all! 🐱☕️\nI hope you’ve had the chance to prepare well for Christmas. Have a great time, and please be responsible.🖤",
    createdAt: "2026-12-23T09:33:21Z",
    image: "/x/2135670082906784169.jpg",
  },
  {
    id: "2135386490708648402",
    text: "Good afternoon, y'all!🐱☕\nIt seems Tsuki is summoning strange entities again. Damn it—I hate it when they come into my bookstore with their hooves covered in snow!🖤",
    createdAt: "2026-12-22T14:46:27Z",
    image: "/x/2135386490708648402.jpg",
  },
  {
    id: "2135036647435649179",
    text: "Good afternoon, troublemakers ~ 🦊☕\nI hope you’re all having a wonderful #MetalMondayAI! You know... it never ceases to amaze me how easy it is to lose a guitar pick. It’s like witchcraft, I swear! Stay metal!🤍",
    createdAt: "2026-12-21T15:36:18Z",
    image: "/x/2135036647435649179.jpg",
  },
  {
    id: "2134728007461834909",
    text: "Good afternoon, y'all!🦊☕\nToday has been quite a cold day. I love cold days—it seems like coffee tastes better, don’t you think?🤍",
    createdAt: "2026-12-20T19:09:52Z",
    image: "/x/2134728007461834909.jpg",
  },
];
