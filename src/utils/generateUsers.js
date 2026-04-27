// src/utils/generateUsers.js
const firstNames = [
  "Alice",
  "Bob",
  "Charlie",
  "Diana",
  "Edward",
  "Fiona",
  "George",
  "Hannah",
  "Ivan",
  "Julia",
  "Kevin",
  "Laura",
  "Michael",
  "Nancy",
  "Oscar",
  "Patricia",
  "Quincy",
  "Rachel",
  "Samuel",
  "Tina",
  "Umar",
  "Victoria",
  "William",
  "Xena",
  "Yusuf",
  "Zara",
  "Ahmed",
  "Bella",
  "Carlos",
  "Delia",
];

const lastNames = [
  "Smith",
  "Johnson",
  "Williams",
  "Brown",
  "Jones",
  "Garcia",
  "Miller",
  "Davis",
  "Rodriguez",
  "Martinez",
  "Hernandez",
  "Lopez",
  "Gonzalez",
  "Wilson",
  "Anderson",
  "Thomas",
  "Taylor",
  "Moore",
  "Jackson",
  "Martin",
  "Lee",
  "Perez",
  "Thompson",
  "White",
  "Harris",
  "Sanchez",
  "Clark",
  "Ramirez",
  "Lewis",
  "Robinson",
];

const domains = [
  "gmail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "company.com",
  "business.net",
  "enterprise.org",
  "mail.co",
];

const kycStatuses = ["Pending", "Approved", "Rejected"];
const deviceTypes = ["Mobile", "Desktop"];
const mobileOS = ["Android", "iOS"];
const desktopOS = ["Windows", "macOS"];

const rand = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

const generateUser = (index) => {
  const firstName = rand(firstNames);
  const lastName = rand(lastNames);
  const domain = rand(domains);
  const deviceType = rand(deviceTypes);
  const os = rand(deviceType === "Mobile" ? mobileOS : desktopOS);

  const unique = `${index}_${Date.now() % 1000000}`;
  const email = `user_${unique}@${domain}`;
  const base = String(randInt(1000000, 9999999));
  const phone = (base + String(index).padStart(5, "0")).slice(0, 12);

  return {
    fullName: `${firstName} ${lastName}`,
    email,
    phone,
    walletBalance: parseFloat((Math.random() * 10000).toFixed(2)),
    isBlocked: Math.random() < 0.1,
    kycStatus: rand(kycStatuses),
    deviceInfo: {
      ipAddress: `${randInt(1, 254)}.${randInt(0, 255)}.${randInt(0, 255)}.${randInt(1, 254)}`,
      deviceType,
      os,
    },
  };
};

const generateUsers = (count = 5000) => {
  const users = [];
  const emails = new Set();
  const phones = new Set();

  for (let i = 0; users.length < count; i++) {
    const user = generateUser(i);
    if (!emails.has(user.email) && !phones.has(user.phone)) {
      emails.add(user.email);
      phones.add(user.phone);
      users.push(user);
    }
  }

  return users;
};

export { generateUsers, generateUser };
