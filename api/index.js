const routes = {
  config: require("../server-routes/config"),
  health: require("../server-routes/health"),
  me: require("../server-routes/me"),
  enquiries: require("../server-routes/enquiries"),
  applications: require("../server-routes/applications"),
  students: require("../server-routes/students"),
  cms: require("../server-routes/cms"),
  attendance: require("../server-routes/attendance"),
  "staff-attendance": require("../server-routes/staff-attendance"),
  "substitute-availability": require("../server-routes/substitute-availability"),
  fees: require("../server-routes/fees"),
  timetable: require("../server-routes/timetable"),
  "timetable-versions": require("../server-routes/timetable-versions"),
  "staff-directory": require("../server-routes/staff-directory"),
  "teacher-assignments": require("../server-routes/teacher-assignments"),
  exams: require("../server-routes/exams"),
  substitutions: require("../server-routes/substitutions"),
  "staff-leave": require("../server-routes/staff-leave"),
  notifications: require("../server-routes/notifications"),
  diary: require("../server-routes/diary"),
  calendar: require("../server-routes/calendar")
};

module.exports = async function handler(req, res) {
  const route = String((req.query && req.query.route) || "").split("/").filter(Boolean).join("/");
  const target = routes[route];
  if (!target) return res.status(404).json({ error: "API route not found." });
  return target(req, res);
};
