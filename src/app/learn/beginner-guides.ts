/**
 * Long-form public beginner lessons.
 * All content is fictional/public and requires no accounts, APIs or storage.
 * Keep separate from pathway card UI for independent frontend collaboration.
 */
export type BeginnerSection = {
  heading: string;
  paragraphs: string[];
  example?: string;
  exampleExplanation?: string;
  tryIt?: string;
  answer?: string;
  commonMistake?: string;
};

export type BeginnerGuide = {
  slug: string;
  title: string;
  introduction: string;
  goals: string[];
  preparation: string;
  sections: BeginnerSection[];
  practice: { question: string; answer: string }[];
  project: { title: string; steps: string[]; check: string };
};

export const beginnerGuides: BeginnerGuide[] = [
  {
    slug: "web-development",
    title: "Web Development: Your First Web Page",
    introduction: "You do not need to know any code before starting. A website is a set of pages people can open in a browser. We will build the words and structure of a very small page, one step at a time.",
    goals: ["Explain what a browser, HTML and a web page are.", "Recognise the opening and closing parts of an HTML tag.", "Write a title, a paragraph, a list and a link.", "Use headings in a sensible order.", "Make a simple club event page you can open on your own device."],
    preparation: "You can follow the examples on paper or in a plain text editor. If you have a computer, use VS Code or any text editor. Save your work as index.html; open that file in a browser to see it. No login or internet connection is needed to open a saved local HTML file.",
    sections: [
      {
        heading: "1. What happens when you open a website?",
        paragraphs: [
          "A browser is an app such as Chrome or Firefox that displays web pages. A web page contains information such as words, pictures and links. When you type an address or open a saved page, the browser reads information and displays it in a way you can use.",
          "HTML stands for HyperText Markup Language. HTML gives a page its structure: which words are headings, which parts are paragraphs and where a link goes. CSS changes the look of the page. JavaScript can make the page respond to actions. We start with HTML because structure comes first.",
          "Think of a web page like a school notice: HTML is the headings and content, CSS is the colours and spacing, and JavaScript could be a button that shows extra information."
        ],
        tryIt: "Name one app you use to open websites. Is a heading part of the page structure or its colour?",
        answer: "Chrome, Firefox and other browsers are valid examples. A heading is structure, so HTML describes it; CSS can change how it looks."
      },
      {
        heading: "2. Meet an HTML tag",
        paragraphs: [
          "Many HTML elements have an opening tag, some content and a closing tag. The opening tag tells the browser where the element starts. The closing tag uses a forward slash to show where it ends.",
          "For example, <p> means 'start a paragraph'. </p> means 'end the paragraph'. The words between them are the paragraph's content. The angle brackets are part of HTML; do not remove them.",
          "Some elements contain other elements. This is called nesting. Always check that you close them in the opposite order that you opened them."
        ],
        example: "<p>Hello, I am learning HTML.</p>",
        exampleExplanation: "The first <p> opens a paragraph. The sentence is the content. </p> closes the paragraph. When a browser displays it, you normally see only the sentence.",
        tryIt: "Write a paragraph that says: Our coding club meets on Friday.",
        answer: "<p>Our coding club meets on Friday.</p>",
        commonMistake: "Forgetting the / in the closing tag. <p>Text<p> is not the same as <p>Text</p>."
      },
      {
        heading: "3. Make a complete first page",
        paragraphs: [
          "A simple page starts with <!doctype html>, which tells the browser to use modern HTML rules. The <html> element holds the page. The <head> contains information about the page, such as its tab title. The <body> holds the information people actually read.",
          "A heading such as <h1> introduces the main topic. A <p> element holds normal text. Type this complete example into a text file and save it as index.html.",
          "Now double-click the file to open it in your browser. The browser tab should say Club Day, while the page should show a large heading and a paragraph."
        ],
        example: "<!doctype html>\n<html lang=\"en\">\n  <head>\n    <meta charset=\"utf-8\">\n    <title>Club Day</title>\n  </head>\n  <body>\n    <h1>Welcome to Club Day</h1>\n    <p>Join us to learn and build together.</p>\n  </body>\n</html>",
        exampleExplanation: "<title> names the browser tab; <h1> names the main topic on the page. The paragraph adds a short explanation.",
        tryIt: "Change the heading to My First Coding Page. Save the file and refresh the browser.",
        answer: "Replace the words inside <h1> ... </h1>, save, and refresh. The visible page heading should now be My First Coding Page.",
        commonMistake: "Saving the file as index.html.txt instead of index.html. Make sure the file really ends in .html."
      },
      {
        heading: "4. Organise the page with headings, lists and links",
        paragraphs: [
          "Use one clear <h1> for the main page title. Use <h2> for main sections under that title. Use <h3> for a topic inside a section. These levels help readers, including people using screen readers, understand the page.",
          "A list of things is easier to read with <ul> (unordered list) and <li> (list item). Each <li> is one item. A link uses <a href=\"address\">link words</a>. The words should tell people where they are going.",
          "A link can point to another website, but that website will need an internet connection. The HTML page you saved still opens offline."
        ],
        example: "<h1>Club Day</h1>\n<h2>Workshops</h2>\n<h3>Web Basics</h3>\n<p>Bring these things:</p>\n<ul>\n  <li>A notebook</li>\n  <li>A pen</li>\n</ul>\n<a href=\"https://example.org\">Read more about our event</a>",
        exampleExplanation: "The Web Basics heading belongs under Workshops, so it uses h3. Each item has its own li element. The link's visible words explain its purpose.",
        tryIt: "Add a second main section called Getting There and a smaller heading called Bus Routes.",
        answer: "Put <h2>Getting There</h2> after the workshop section, followed by <h3>Bus Routes</h3>.",
        commonMistake: "Choosing h3 because the text looks smaller rather than because the topic belongs under h2. Heading levels explain meaning, not just size."
      },
      {
        heading: "5. Check your page like a beginner developer",
        paragraphs: [
          "After changing your file, save it and refresh the browser. Read the page from top to bottom. Can someone understand the main topic without knowing the colours or text sizes?",
          "Test each link and check that the words say where it leads. Make sure your headings are in order. If the browser seems to show the HTML tags as plain text, confirm that the file ends in .html and is opening in a browser.",
          "You do not need a perfect design today. A clear, working page is a real achievement. The next steps in web development are CSS for appearance and JavaScript for interaction."
        ],
        tryIt: "Explain the difference between <title> and <h1> without looking back.",
        answer: "<title> normally labels the browser tab. <h1> is the main heading that people see on the page."
      }
    ],
    practice: [
      { question: "What is the purpose of HTML?", answer: "HTML gives a web page its structure and meaning, such as headings, paragraphs, lists and links." },
      { question: "Which heading should contain a subsection under an h2?", answer: "Use h3 for a subsection inside an h2 section." },
      { question: "Why should a link say 'View the workshop schedule' rather than just 'click here'?", answer: "Descriptive link text helps readers understand where it goes, including people using a screen reader." }
    ],
    project: {
      title: "Project: Create a one-page club invitation",
      steps: [
        "Create a file called index.html with the doctype, html, head, title and body sections.",
        "Add an h1 with your event name and a paragraph explaining the event.",
        "Add two h2 sections called Activities and Getting There.",
        "Under Activities, make a short list with at least three items.",
        "Under Getting There, add an h3 called Bus Routes and a sentence about transport.",
        "Add a descriptive link. It may point to an example website or another page you own.",
        "Open your file in a browser, check the headings and list, and save a screenshot or short note of what works."
      ],
      check: "Your finished page must open as an HTML file, show its main title, two sections, a list, a smaller subsection and a useful link. Explain in one sentence why you used h1, h2 and h3."
    }
  },
  {
    slug: "python-programming",
    title: "Python Programming: From Zero to Your First Loop",
    introduction: "Python is a programming language used to give a computer instructions. You do not need coding experience for this lesson. We will begin with one instruction, store a value, work with numbers and finally repeat an instruction using a loop.",
    goals: ["Explain what Python code does.", "Use print to show a message.", "Store and update a number in a variable.", "Understand lists and for loops.", "Trace a running total and handle an empty list."],
    preparation: "You can learn on paper. To run the code, open an approved Python editor or Python 3 on your computer. Write one example at a time and compare the result with the expected output. Keep each line's spaces exactly as shown.",
    sections: [
      {
        heading: "1. What is programming?",
        paragraphs: [
          "Programming means writing clear instructions for a computer. A computer follows the instructions you give it; it does not guess what you meant. Python lets us write many instructions in words and symbols that are easier for people to read.",
          "A program runs from top to bottom unless something changes that order. The function print() tells Python to show information. Words placed inside quotation marks are called a string. Strings are text, not numbers."
        ],
        example: "print(\"Hello, UDA!\")\nprint(\"I am learning Python.\")",
        exampleExplanation: "Python runs the first line and prints Hello, UDA! Then it runs the second line and prints I am learning Python. Each print creates a new output line.",
        tryIt: "Change the first message to Hello, world! and predict what will appear.",
        answer: "The first line displays Hello, world! The second line remains I am learning Python.",
        commonMistake: "Forgetting quotation marks around text, such as print(Hello). Python will treat Hello as a name that has not been defined."
      },
      {
        heading: "2. Store information in a variable",
        paragraphs: [
          "A variable is a name for a value the program remembers. Imagine a labelled box: the label is the variable name and the value is what is inside.",
          "In Python, = means assign a value. It is not the same as asking whether two values are equal. We can start with a number, change the number and then print it.",
          "In the example, projects is the variable name. The second instruction takes the old value (2), adds 1 and saves the new value (3)."
        ],
        example: "projects = 2\nprojects = projects + 1\nprint(projects)",
        exampleExplanation: "First projects is 2. Then Python calculates 2 + 1 and stores 3 in projects. print(projects) displays 3.",
        tryIt: "Start with projects = 4 and add 2. What will print?",
        answer: "6, because 4 + 2 = 6.",
        commonMistake: "Putting numbers in quotes when you want to calculate: '2' is text, while 2 is a number."
      },
      {
        heading: "3. Make a list of values",
        paragraphs: [
          "A list holds several values together in a fixed order. Python writes a list using square brackets. We separate items with commas.",
          "For a coding club, [2, 5, 3] might be the number of projects completed on three days. The list itself does not add anything; it only stores the three numbers.",
          "An empty list [] has no items. That is allowed. A good program should still behave sensibly when a list is empty."
        ],
        example: "daily_projects = [2, 5, 3]\nprint(daily_projects)",
        exampleExplanation: "The variable daily_projects stores a list containing 2, 5 and 3. print shows the list; it does not calculate the total.",
        tryIt: "Write a list containing 1, 0 and 4. Then write an empty list.",
        answer: "[1, 0, 4] and [] are both valid lists."
      },
      {
        heading: "4. Repeat instructions with a for loop",
        paragraphs: [
          "A loop runs the same instruction more than once. A for loop takes each item from a list, one at a time.",
          "The line ending with a colon (:) begins the loop. The next indented line belongs to the loop. The spaces at the start of that line matter in Python.",
          "In the example, count first becomes 2, then 5, then 3. The print inside the loop runs three times. When all items are finished, the loop stops."
        ],
        example: "for count in [2, 5, 3]:\n    print(count)",
        exampleExplanation: "The output is 2, then 5, then 3 on three separate lines. The print is inside the loop because it has four spaces before it.",
        tryIt: "What changes if the list is [7, 1]? What if the list is []?",
        answer: "For [7, 1], Python prints 7 and then 1. For [], there are no items, so the loop body runs zero times and prints nothing.",
        commonMistake: "Forgetting the colon or the spaces before print. Indentation changes which instructions repeat."
      },
      {
        heading: "5. Build a running total, one step at a time",
        paragraphs: [
          "Sometimes we need one total for all the numbers in a list. Start a variable called total at 0. Inside the loop, add each new count to the existing total. After the loop ends, print the final total once.",
          "The short instruction total += count means the same thing as total = total + count. The total remembers its previous value each time the loop runs.",
          "Trace the numbers: start at 0; add 2 to reach 2; add 5 to reach 7; add 3 to reach 10. Because the final print is not indented, it happens after the loop. With an empty list, total stays 0 and the final print displays 0."
        ],
        example: "total = 0\nfor count in [2, 5, 3]:\n    total += count\nprint(total)",
        exampleExplanation: "There are three additions, but only one printed final total: 10. Move print(total) inside the loop and it would print 2, 7 and 10 instead.",
        tryIt: "Change the counts to [0, 4, 0]. Predict the final total and the running totals.",
        answer: "The running totals are 0, 4 and 4. The final total is 4.",
        commonMistake: "Resetting total = 0 inside the loop. That loses the earlier additions each time and produces the wrong result."
      }
    ],
    practice: [
      { question: "What does print('Hi') do?", answer: "It displays the text Hi." },
      { question: "What is the result of x = 3 followed by x = x + 2?", answer: "x becomes 5." },
      { question: "What happens when a for loop receives []?", answer: "It repeats zero times. A print after the loop can still run." }
    ],
    project: {
      title: "Project: Make a weekly project counter",
      steps: [
        "Write three fictional counts, such as [1, 4, 2], for projects finished on different days.",
        "Write total = 0 before a for loop.",
        "Use for count in counts: and add each count to total inside the loop.",
        "Print the final total after the loop and check that 1 + 4 + 2 equals 7.",
        "Try the input [0, 4, 0]. The output should be 4.",
        "Try an empty list []. The output should be 0.",
        "Keep a short table on paper showing each count and the running total; compare it to the code."
      ],
      check: "Your program should print a single final total, work with zero values and produce 0 for an empty list. Explain what the indentation does and why total starts at 0."
    }
  },
  {
    slug: "data-analysis",
    title: "Data Analysis: Understand Your First Small Dataset",
    introduction: "Data is information we can collect and study. Data analysis means asking a clear question, checking the numbers and explaining what they tell us. No coding or advanced mathematics is needed to begin.",
    goals: ["Explain what a dataset is.", "Read a small table with clear labels.", "Find totals, differences and the highest value.", "Notice ties and missing data.", "Write a short, honest summary without guessing causes."],
    preparation: "You only need paper and a pencil, or a phone calculator. We will use fictional counts of projects completed by a coding club. These numbers are made up for learning and do not describe real UDA members.",
    sections: [
      {
        heading: "1. What counts as data?",
        paragraphs: [
          "Data can be numbers, words or other recorded information. For example, a club might count how many coding projects were completed each week. Those counts are data.",
          "A dataset is a group of related pieces of data. A small table is often the easiest way to display them. A row can represent one week, while columns tell us what the week is and how many projects were finished.",
          "Always ask what a number means before doing maths. The number 5 alone is unclear. '5 projects completed in Week 2' is much more useful."
        ],
        example: "Week | Projects completed\nWeek 1 | 3\nWeek 2 | 5\nWeek 3 | 2",
        exampleExplanation: "The left side identifies the time period. The right side is a count of completed projects. Each number uses the same unit: projects.",
        tryIt: "What does the number 5 mean in this table?",
        answer: "The club completed 5 projects in Week 2."
      },
      {
        heading: "2. Ask a question before calculating",
        paragraphs: [
          "Analysis starts with a question. 'How many projects did the club complete altogether?' is different from 'Which week was busiest?' You need different calculations to answer different questions.",
          "Make sure you know what the data measures. It is possible to count completed projects, but those counts alone do not tell us how difficult the projects were or how many hours people worked.",
          "For a beginner, it helps to write the question above the table. Then circle the numbers you need."
        ],
        tryIt: "Which question needs addition: How many projects in total, or which week has the highest count?",
        answer: "Total projects needs addition. To find the highest week, compare the values."
      },
      {
        heading: "3. Find a total and a difference",
        paragraphs: [
          "A total tells you how many there were across all the weeks. Add the numbers together, using the same unit each time.",
          "A difference compares two numbers using subtraction. To find how much the count changed from Week 1 to Week 2, subtract the first count from the second.",
          "Be careful with direction. Week 2 minus Week 1 equals 5 - 3 = 2, an increase of 2 projects. Week 1 minus Week 2 would be -2; that is a different direction."
        ],
        example: "Week 1: 3 projects\nWeek 2: 5 projects\nWeek 3: 2 projects\nTotal = 3 + 5 + 2 = 10 projects\nChange (Week 1 to Week 2) = 5 - 3 = +2 projects",
        exampleExplanation: "Ten is the combined total across three weeks. Two is the increase from Week 1 to Week 2. These numbers answer different questions.",
        tryIt: "How many fewer projects were completed in Week 3 than Week 2?",
        answer: "5 - 2 = 3 fewer projects in Week 3.",
        commonMistake: "Reporting a total as if it were a difference, or forgetting to mention the unit (projects)."
      },
      {
        heading: "4. Find the highest value and notice ties",
        paragraphs: [
          "The highest value is the biggest number in the data. If a club finishes 3, 5 and 2 projects, the highest is 5 in Week 2.",
          "Sometimes two weeks share the highest number. For example, 5, 2 and 5 has a tie: Week 1 and Week 3 are both highest. It would be wrong to pick only one.",
          "Also look at the middle week. Week 1 and Week 3 can have the same number even when the count dropped in between. A first-to-last change of zero does not mean 'nothing happened'."
        ],
        example: "Week 1: 5\nWeek 2: 2\nWeek 3: 5\nTotal = 12\nHighest = 5 (Weeks 1 and 3)\nChange from Week 1 to Week 3 = 0",
        exampleExplanation: "The total is 12 projects, and both Week 1 and Week 3 share the highest count. The week-to-week pattern still changed.",
        tryIt: "For the counts [4, 4, 1], which weeks are highest?",
        answer: "Week 1 and Week 2 are tied at 4 projects.",
        commonMistake: "Writing 'Week 1 is highest' and leaving out Week 2 when the two weeks tie."
      },
      {
        heading: "5. Check your data and explain it carefully",
        paragraphs: [
          "Before giving an answer, check that every week has a value and that all the numbers describe the same thing. A blank value is not automatically zero. It may mean the information is missing.",
          "Use short, clear sentences. Include the units and the weeks you are discussing. For example: 'The club completed 10 projects over three weeks. Week 2 had the highest count, with 5 projects.'",
          "Do not guess the reason for a change when your data does not show it. A higher count might have many possible explanations. You need more evidence before claiming why it happened.",
          "You can share your results in a small table or a simple report. This skill is useful in school, community projects and work, even without software."
        ],
        tryIt: "A table says Week 1 = 3, Week 2 = blank, Week 3 = 2. Can you say the total is 5?",
        answer: "Not as a complete three-week total. The Week 2 value is missing, not necessarily 0. You can report a known subtotal of 5 and say one week is missing.",
        commonMistake: "Treating missing information as zero or claiming a cause that the data does not prove."
      }
    ],
    practice: [
      { question: "What is a dataset?", answer: "A collection of related information, such as counts recorded each week." },
      { question: "For [2, 5, 3], what is the total and which week is highest?", answer: "The total is 10 projects. Week 2 is highest with 5 projects." },
      { question: "What do you do with a blank number in a table?", answer: "Mark it as missing and ask for the correct information. Do not assume it is zero." }
    ],
    project: {
      title: "Project: Write a three-week club report",
      steps: [
        "Make a table with the headings Week and Projects completed.",
        "Use fictional numbers for Week 1, Week 2 and Week 3; include two weeks with the same count.",
        "Add all the counts and write the total with the unit 'projects'.",
        "Calculate Week 3 minus Week 1, and explain whether the count rose, fell or stayed the same.",
        "Find the highest value. List every week that is tied for highest.",
        "Write two short sentences describing what happened without guessing why.",
        "Check your table and maths again. Explain what extra information you would need to understand the cause of any changes."
      ],
      check: "Your finished report must have labels, three counts, a correct total, a first-to-last comparison, all tied highest weeks and a careful explanation. Use only fictional data."
    }
  }
];
