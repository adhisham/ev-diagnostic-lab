import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
export const history = sqliteTable("history", {
  id: integer("id").primaryKey({autoIncrement:true}),
  owner: text("owner").notNull(),
  question: text("question").notNull(),
  result: text("result").notNull(),
}, t => [index("history_owner").on(t.owner,t.id)]);
