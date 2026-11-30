import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const sql=readFileSync(new URL("../../docs/sql/works_client_signoff_handover_review.sql",import.meta.url),"utf8");
const functions=[...sql.matchAll(/create function public\.([a-z_]+)\([\s\S]*?as (\$[a-z_]+\$)([\s\S]*?)\2;/gi)];

test("all eight completion SQL procedures are included in collision check",()=>{
 assert.equal(functions.length,8,"Guard parser must scan all eight PL/pgSQL functions");
});

test("PL/pgSQL declared variables never shadow SQL table aliases",()=>{
 for(const [,name,,body] of functions){
  const declaration=body.match(/\bdeclare\b([\s\S]*?)\bbegin\b/i)?.[1]??"";
  const variables=[...declaration.matchAll(/\b([a-z_][a-z0-9_]*)\s+(?:uuid|record|text|boolean|integer|bigint)\b/gi)]
   .map(m=>m[1].toLowerCase());
  const aliases=[...body.matchAll(/\b(?:from|join)\s+(?:public|auth)\.[a-z_][a-z0-9_]*\s+(?:as\s+)?([a-z_][a-z0-9_]*)\b/gi)]
   .map(m=>m[1].toLowerCase());
  for(const variable of variables){
   assert.ok(!aliases.includes(variable),
    `Function ${name}: declared variable "${variable}" shadows a SQL table alias`);
  }
  assert.doesNotMatch(body,/\bselect\s+([a-z_][a-z0-9_]*)\s+into\s+\1\b/i,
   `Function ${name} contains an ambiguous unqualified SELECT INTO`);
 }
});

test("delivery uses named state record and handover reviewer uses distinct preparer identifier",()=>{
 assert.match(sql,/into delivery_state/);
 assert.match(sql,/from public\.works_projects verified_project/);
 assert.match(sql,/select h\.prepared_by into preparer_id/);
 assert.doesNotMatch(sql,/declare caller uuid; project record;/i);
 assert.doesNotMatch(sql,/select prepared_by into prepared_by/i);
});
