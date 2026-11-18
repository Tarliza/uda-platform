// Pure, dependency-free checks for a deliberately narrow test-only operation.
// Auth creation, membership activation, and age verification are NOT included.
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const usernamePattern = /^[a-z][a-z0-9_]{2,29}$/;

export function parseProvisioningArgs(args) {
  let uid;
  let username;
  let apply = false;
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (flag === "--uid" && !uid) {
      uid = args[++i];
    } else if (flag === "--username" && !username) {
      username = args[++i];
    } else if (flag === "--apply" && !apply) {
      apply = true;
    } else {
      throw new Error("Invalid arguments. See docs/development/trusted-provisioning.md.");
    }
  }
  if (!uid || !uuidPattern.test(uid)) {
    throw new Error("A valid Auth user UUID is required via --uid.");
  }
  if (!username || !usernamePattern.test(username)) {
    throw new Error("Username must match ^[a-z][a-z0-9_]{2,29}$.");
  }
  // Until UDA's real verification workflow is approved, this is strictly
  // limited to clearly fictional test identities.
  if (!username.startsWith("uda_test_")) {
    throw new Error("Only uda_test_ usernames may be provisioned in this phase.");
  }
  return { uid, username, apply };
}

export function candidateIsEligible(user) {
  return Boolean(user && user.id && user.email && user.email_confirmed_at && !user.is_anonymous);
}
