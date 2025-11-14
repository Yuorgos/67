import { MongoClient } from "mongodb";

const uri = process.env.MONGO_URL; 

export const client = new MongoClient(uri);

try {
  await client.connect();
  console.log("MongoDB Atlas connected");
} catch (err) {
  console.error("MongoDB error:", err);
}
