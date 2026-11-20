import test from "node:test";
import assert from "node:assert/strict";
import {isValidMemberUsername} from "../../src/lib/member/username.mjs";

test("validates real member profile constraint accurately",()=>{
  for(const name of ["abc","a_1","student_2026","a".repeat(30),"adult_member","x0_"]){
    assert.equal(isValidMemberUsername(name),true,name);
  }
  for(const name of ["a","ab","1abc","_user","AUser","user.name","first last","-admin",
    "a".repeat(31),"école","semi;colon","abc\n","abc\0","a/b",null,undefined,1,{},[]]){
    assert.equal(isValidMemberUsername(name),false,String(name));
  }
});
test("does not implicitly normalize identity values or accept invisible characters",()=>{
  assert.equal(isValidMemberUsername(" student"),false);
  assert.equal(isValidMemberUsername("student "),false);
  assert.equal(isValidMemberUsername("a\u200bb"),false);
  assert.equal(isValidMemberUsername("a\tuser"),false);
});
