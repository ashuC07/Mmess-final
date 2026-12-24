// Edit your mess details here. No other file needs to change.
window.MESS = {
  // used until Supabase is connected; after that the admin's timings are shown
  lunch:  ["11:30", "15:00"],
  dinner: ["19:00", "22:00"],
  menuIsSample: true,   // set to false after you type your real menu
  menu: [
    ["Monday",    ["Varan bhaat","Batata bhaji","Chapati","Koshimbir"], ["Matki usal","Jeera rice","Chapati","Taak"]],
    ["Tuesday",   ["Amti","Vangyachi bhaji","Chapati","Rice"],          ["Pithla","Bhakri","Thecha","Rice"]],
    ["Wednesday", ["Chole","Rice","Chapati","Salad"],                   ["Dal tadka","Bhendi fry","Chapati","Rice"]],
    ["Thursday",  ["Varan bhaat","Cabbage bhaji","Chapati","Pickle"],   ["Masale bhaat","Kadhi","Papad"]],
    ["Friday",    ["Chavli usal","Rice","Chapati","Koshimbir"],         ["Paneer bhaji","Chapati","Rice","Dal"]],
    ["Saturday",  ["Misal","Pav","Rice","Taak"],                        ["Khichdi","Kadhi","Papad","Pickle"]],
    ["Sunday",    ["Puri","Shrikhand","Batata bhaji","Masale bhaat"],   ["Dal khichdi","Curd","Papad"]]
  ],
  plans: [
    { name: "One meal a day",  price: "", points: ["Lunch or dinner","30-day plan","Your own QR card"] },
    { name: "Two meals a day", price: "", points: ["Lunch and dinner","30-day plan","Your own QR card"] }
  ]   // type a price like "₹1500 / month"; empty shows "Ask at the counter"
};
