/**
 * UDA Learn — public, no-account foundational course units.
 * The introductory unit is the existing detailed /guide lesson.
 * No false claims of certification, tracking, assessment or enrollment.
 */
export type CourseUnit = {
  slug: string;
  title: string;
  outcome: string;
  preparation: string;
  concepts: { title: string; explanation: string[]; example: string; walkthrough: string; question: string; answer: string }[];
  project: { title: string; steps: string[]; review: string };
};
export type Course = {
  pathway: string;
  name: string;
  introduction: string;
  units: CourseUnit[];
};

export const courses: Course[] = [
  {
    pathway: "web-development",
    name: "Web Development Foundations",
    introduction: "Begin with your first HTML page, then learn to organise it, style it and add simple interactions. Every unit builds something you can save locally.",
    units: [
      {
        slug: "html-content",
        title: "Unit 2 — Organise a useful HTML page",
        outcome: "Create a small page using meaningful sections, lists, links and image descriptions.",
        preparation: "Finish the first HTML page lesson. Keep index.html open in a text editor. If you are using paper, write down the tags and their contents.",
        concepts: [
          {
            title: "Meaning comes before appearance",
            explanation: ["A web page has a structure even when it has no colours. Visitors need to understand what the page is about and which information belongs together.", "A heading introduces the content that follows. Use h1 for the main title, h2 for sections and h3 for a topic within one section. Don't skip levels merely to make text look smaller."],
            example: "<h1>Saturday Coding Club</h1>\n<h2>When we meet</h2>\n<p>Saturday at 10:00.</p>\n<h2>What we learn</h2>\n<h3>Web pages</h3>\n<p>We build pages using HTML.</p>",
            walkthrough: "The page has one main subject, two main sections and a subsection inside What we learn. The paragraph stays under its related heading.",
            question: "If you add a section called 'Where we meet', which heading level fits?", answer: "h2, because it is another main section alongside When we meet and What we learn."
          },
          {
            title: "Choose the correct kind of list",
            explanation: ["Lists show related items without hiding them in one long paragraph. An unordered list (ul) is useful when order does not matter; an ordered list (ol) is useful when order matters.", "Each list item goes inside an li element. Opening and closing tags are important so the browser can identify where an item ends."],
            example: "<h2>Bring these items</h2>\n<ul>\n  <li>A notebook</li>\n  <li>A pen</li>\n</ul>\n<h2>Steps</h2>\n<ol>\n  <li>Open your editor</li>\n  <li>Save the page</li>\n</ol>",
            walkthrough: "The items to bring can appear in any order, so ul fits. The steps have a sequence, so ol fits.",
            question: "Should a recipe's numbered cooking instructions use ul or ol?", answer: "ol, because the steps happen in a meaningful order."
          },
          {
            title: "Write links and useful image descriptions",
            explanation: ["A link points to a destination. Its visible words should explain where it goes; 'View meeting details' is more useful than 'click here'.", "An image uses the img element with a source (src) and alternate text (alt). The alt text describes useful information for a person who cannot see the image. If an image is only decorative, its alt text can be empty."],
            example: "<a href=\"https://example.org\">View club details</a>\n<img src=\"club-photo.jpg\" alt=\"Two learners sharing a laptop at a workshop\">",
            walkthrough: "The link describes its destination. The picture uses alt text that communicates its relevant content; the image file would need to be saved alongside the page to display offline.",
            question: "Why is 'click here' a weak link label?", answer: "It hides the destination, especially for readers navigating by links."
          }
        ],
        project: {
          title: "Project: Improve your club invitation",
          steps: ["Open the first HTML page you made.", "Organise it into at least three meaningful sections with an h1 and h2 headings.", "Add one ul list and one ol list.", "Add a descriptive link and, if you have an image file, an img with useful alt text.", "Open the saved HTML locally and check that each section reads logically."],
          review: "A reader should understand the event, where to go and how to participate without relying on colour or font size."
        }
      },
      {
        slug: "css-first-styles",
        title: "Unit 3 — Style a page using CSS",
        outcome: "Connect a CSS file and confidently style text, spacing, backgrounds and simple layouts.",
        preparation: "You need your index.html from Unit 2 and a text editor. Create a second file named styles.css in the same folder.",
        concepts: [
          {
            title: "HTML and CSS do different jobs",
            explanation: ["HTML tells the browser what information means. CSS controls how that information looks. A CSS rule chooses an element with a selector and sets one or more properties.", "For example, h1 selects main headings. The property color changes the text colour. Curly braces group the styling rules."],
            example: "h1 {\n  color: navy;\n  font-size: 2rem;\n}",
            walkthrough: "The browser finds each h1 element and gives its text a navy colour and a larger size. HTML is unchanged.",
            question: "What does the selector p choose?", answer: "All p paragraph elements on the page."
          },
          {
            title: "Connect the stylesheet",
            explanation: ["A stylesheet will not affect the page until you connect it. Add a link element inside the HTML head that points to styles.css.", "After changing CSS, save styles.css and refresh the browser. If nothing changes, double-check the file name and that both files are in the same folder."],
            example: "<head>\n  <meta charset=\"utf-8\">\n  <title>Club Day</title>\n  <link rel=\"stylesheet\" href=\"styles.css\">\n</head>",
            walkthrough: "rel tells the browser that this is a stylesheet. href points to the file. In this example both files live beside each other.",
            question: "Where should the link to styles.css appear?", answer: "Inside the head section of the HTML document."
          },
          {
            title: "Spacing and comfortable reading",
            explanation: ["Margin gives space outside an element; padding gives space inside its boundary. Use comfortable line spacing and avoid long, edge-to-edge text lines.", "A page also needs to work on a narrow phone. A max-width and automatic horizontal margins keep content readable without forcing desktop-sized layouts."],
            example: "body {\n  font-family: Arial, sans-serif;\n  line-height: 1.6;\n  max-width: 44rem;\n  margin: 0 auto;\n  padding: 1rem;\n}\nsection {\n  margin-bottom: 2rem;\n}",
            walkthrough: "The text has breathing room. max-width limits very long lines, while width can still shrink to a phone screen.",
            question: "What is the difference between padding and margin?", answer: "Padding is inner space; margin is outer space."
          }
        ],
        project: {
          title: "Project: Give your invitation a readable design",
          steps: ["Link styles.css to index.html.", "Add a readable font and line height to the body.", "Give headings consistent colour and spacing.", "Add padding around the page and margins between sections.", "Check your page at narrow and wide browser widths. Avoid text that requires sideways scrolling."],
          review: "The page should remain understandable without CSS, and become more comfortable to read when CSS is enabled."
        }
      },
      {
        slug: "javascript-first-interaction",
        title: "Unit 4 — Add your first JavaScript interaction",
        outcome: "Understand a button, an event and a safe change to visible page text.",
        preparation: "Finish the HTML and CSS units. Create a new file called script.js next to index.html.",
        concepts: [
          {
            title: "What JavaScript adds",
            explanation: ["HTML gives structure and CSS gives appearance. JavaScript can respond when someone does something, such as pressing a button.", "An event is an action the browser notices. A click is one example. We can respond to a click by updating some text."],
            example: "<p id=\"message\">Welcome to our club.</p>\n<button type=\"button\" id=\"show-details\">Show details</button>",
            walkthrough: "The paragraph and button already exist in HTML. The id labels let JavaScript find those particular elements.",
            question: "What is the purpose of the button's id?", answer: "It gives the button a unique label that JavaScript can find."
          },
          {
            title: "Connect JavaScript and listen for an action",
            explanation: ["Load script.js with a script element placed near the end of the body. The browser reads the page first, so the button exists by the time JavaScript runs.", "document.getElementById finds an element. addEventListener listens for a named event. The function runs when that event occurs."],
            example: "<script src=\"script.js\"></script>\n\n// In script.js:\nconst button = document.getElementById('show-details');\nbutton.addEventListener('click', () => {\n  console.log('Button clicked');\n});",
            walkthrough: "When you click the button, JavaScript prints a message in the browser developer console. This verifies that the event handler is connected.",
            question: "What does 'click' describe in addEventListener?", answer: "The event the browser will listen for."
          },
          {
            title: "Change visible text",
            explanation: ["The textContent property changes the words inside an element. It is safer for plain text than building HTML strings with innerHTML.", "Keep the button label clear, and make sure someone using a keyboard can activate the button using its normal browser behaviour."],
            example: "const button = document.getElementById('show-details');\nconst message = document.getElementById('message');\nbutton.addEventListener('click', () => {\n  message.textContent = 'We meet every Saturday at 10:00.';\n});",
            walkthrough: "The message begins as a welcome. After the click, it shows meeting details. No page reload is required.",
            question: "Why use textContent for a plain sentence?", answer: "It puts text on the page without treating the sentence as HTML code."
          }
        ],
        project: {
          title: "Project: Interactive event notice",
          steps: ["Add a paragraph and a Show details button to the HTML page.", "Create script.js and connect it before the closing body tag.", "Add a click event listener that changes the paragraph's text.", "Click and keyboard-activate the button to check it works.", "Temporarily disable JavaScript and verify that essential event information is still available on the page."],
          review: "The button should respond consistently, while important information remains accessible to users who cannot run JavaScript."
        }
      }
    ]
  },
  {
    pathway: "python-programming",
    name: "Python Programming Foundations",
    introduction: "Use simple programs to practise input, decisions and reusable functions after learning variables and loops.",
    units: [
      {
        slug: "strings-and-input",
        title: "Unit 2 — Text, numbers and input",
        outcome: "Store text and numbers, ask for input and convert input when doing arithmetic.",
        preparation: "Complete the first Python lesson. Use Python 3 or trace examples on paper.",
        concepts: [
          {
            title: "Text and numbers behave differently",
            explanation: ["A string is text surrounded by quotes. An integer is a whole number without quotes. Python does different things with text and numbers.", "Adding two numbers calculates a sum. Adding two strings joins their characters. This difference is important when reading user input."],
            example: "print(2 + 3)      # 5\nprint('2' + '3')  # 23",
            walkthrough: "The first instruction uses numbers and produces 5. The second joins two text strings and produces 23.",
            question: "What will 'Hi' + ' there' produce?", answer: "Hi there, because Python joins the two strings."
          },
          {
            title: "Ask for user input",
            explanation: ["input() pauses and waits for someone to type a response. The response is always returned as text, even if the person types digits.", "Give a clear prompt. Keep your program understandable by naming the variable after what it stores."],
            example: "name = input('What is your name? ')\nprint('Hello, ' + name)",
            walkthrough: "If the user types Sam, the output is Hello, Sam. The + operator joins strings.",
            question: "If someone types 7 into input(), is the returned value text or a number?", answer: "Text. input() returns a string."
          },
          {
            title: "Convert input for calculations",
            explanation: ["Use int() to convert suitable text digits into a whole number. If the user enters words instead of digits, int() can fail with an error, so real apps need input validation.", "For now, test your program with a valid whole number. Then try an invalid input and observe the error rather than hiding it."],
            example: "projects = int(input('How many projects? '))\nprint(projects + 1)",
            walkthrough: "If a user enters 4, int converts '4' into 4 and the program prints 5.",
            question: "Why does '4' + '1' not equal 5?", answer: "Both values are text, so Python joins them into '41' rather than adding numbers."
          }
        ],
        project: {
          title: "Project: Project-count greeting",
          steps: ["Ask the user for a name.", "Ask how many projects they completed using input().", "Convert the count using int().", "Print a greeting and the count plus one.", "Test with a valid number such as 3; describe what happens with invalid text."],
          review: "Explain which values are strings, which are integers, and why conversion is necessary."
        }
      },
      {
        slug: "conditions",
        title: "Unit 3 — Make decisions with if statements",
        outcome: "Use comparisons, if and else to make a program choose between two paths.",
        preparation: "You should know variables and int().",
        concepts: [
          {
            title: "What is a condition?",
            explanation: ["A condition is a question that is either True or False. Comparisons let a program decide what to do based on a value.", "The symbols > and < compare sizes. >= means greater than or equal to, and == checks whether values are equal. One = assigns a value; two == compares it."],
            example: "score = 7\nprint(score >= 5)\nprint(score == 10)",
            walkthrough: "7 is at least 5, so the first result is True. 7 is not 10, so the second is False.",
            question: "What is the difference between = and ==?", answer: "= assigns a value; == asks whether values are equal."
          },
          {
            title: "Choose using if and else",
            explanation: ["An if statement runs its indented block only when the condition is True. An else block runs when the condition is False.", "Indentation is part of Python's grammar. Keep code belonging to each branch indented consistently."],
            example: "projects = 3\nif projects >= 2:\n    print('Goal reached')\nelse:\n    print('Keep going')",
            walkthrough: "The condition 3 >= 2 is True, so the program prints Goal reached. It skips the else branch.",
            question: "What happens if projects is 1?", answer: "The condition is False and the program prints Keep going."
          },
          {
            title: "Avoid unfair assumptions",
            explanation: ["Programs make decisions using the rules you write. They do not know the full story behind a number.", "A learning app should not label a person as incapable because they completed fewer exercises. Choose supportive messages and explain what the threshold measures."],
            example: "completed = 1\nif completed >= 2:\n    print('You reached today's practice target')\nelse:\n    print('You can practise again when ready')",
            walkthrough: "The message describes a practice target, not the person's ability or worth.",
            question: "Does missing a practice target prove someone lacks programming ability?", answer: "No. A simple threshold cannot measure a person's overall skills."
          }
        ],
        project: {
          title: "Project: Practice-goal checker",
          steps: ["Ask for a whole-number practice count.", "Use an if statement to compare the count with a goal of 3.", "Print one helpful message if the goal is reached and a different supportive message otherwise.", "Test counts 0, 3 and 5.", "Explain the effect of changing >= to >."],
          review: "Both branches must work, including the exact boundary value of 3."
        }
      },
      {
        slug: "functions",
        title: "Unit 4 — Write reusable functions",
        outcome: "Define a function, pass it an argument and return a useful result.",
        preparation: "You should know variables, print(), basic arithmetic and conditions.",
        concepts: [
          {
            title: "Why functions help",
            explanation: ["A function is a named group of instructions you can use more than once. You define it using def and call it by its name.", "Functions make programs easier to understand. Instead of copying the same calculation several times, you give that calculation one meaningful name."],
            example: "def greet():\n    print('Welcome to UDA')\n\ngreet()\ngreet()",
            walkthrough: "The function is defined once and called twice, so the message is printed twice.",
            question: "Does defining a function always run it immediately?", answer: "No. It runs when you call it."
          },
          {
            title: "Pass information into a function",
            explanation: ["A parameter is a name for information the function expects. An argument is the actual value you pass when calling it.", "The function can use its parameter like a normal variable while it runs."],
            example: "def greet(name):\n    print('Hello, ' + name)\n\ngreet('Amina')",
            walkthrough: "name is the parameter. 'Amina' is the argument supplied when the function is called.",
            question: "What would greet('Sam') display?", answer: "Hello, Sam."
          },
          {
            title: "Return a result",
            explanation: ["print() displays something; return sends a result back to the rest of your program. The program can store or use that result later.", "Choose a clear name for a function and test it with different values, including zero."],
            example: "def total_projects(a, b):\n    return a + b\n\nresult = total_projects(2, 4)\nprint(result)",
            walkthrough: "The function returns 6, which is stored in result. Then print displays it.",
            question: "What is the difference between return and print?", answer: "return gives the value back to the caller; print displays it."
          }
        ],
        project: {
          title: "Project: Reusable weekly counter",
          steps: ["Write a function total_projects(a, b, c) that returns the sum.", "Call it with 1, 2 and 3 and print the returned value.", "Call it with 0, 4 and 0.", "Use an if statement to print a practice message based on the returned total.", "Explain why the calculation is easier to reuse as a function."],
          review: "The results should be 6 and 4, and the function should return rather than only print the total."
        }
      }
    ]
  },
  {
    pathway: "data-analysis",
    name: "Data Analysis Foundations",
    introduction: "Learn to organise information, calculate simple summaries and make useful charts without inventing conclusions.",
    units: [
      {
        slug: "clean-tables",
        title: "Unit 2 — Organise and check a dataset",
        outcome: "Make a clear data table, recognise missing values and spot obvious inconsistencies.",
        preparation: "Complete the first data analysis lesson and bring paper or a spreadsheet app.",
        concepts: [
          {
            title: "Rows, columns and units",
            explanation: ["A table arranges data into rows and columns. A row describes one record; each column describes a particular type of information.", "Always include a heading for each column, and write down units. A number such as 12 could represent people, minutes or finished projects."],
            example: "Week | Projects finished\n1    | 3\n2    | 4\n3    | 2",
            walkthrough: "Each row is a week. Projects finished is a count, and the labels tell us exactly what each number means.",
            question: "Why is a heading like 'Number' not as useful as 'Projects finished'?", answer: "It does not explain what was counted."
          },
          {
            title: "Missing does not mean zero",
            explanation: ["A blank value may mean nobody recorded the result. Zero means someone checked and found none. Treating those as equal can make a report misleading.", "Record missing values consistently and ask for clarification before calculating a complete total."],
            example: "Week 1: 3 projects\nWeek 2: missing\nWeek 3: 2 projects\nKnown subtotal: 5 projects",
            walkthrough: "The known values add to 5, but that is not the complete total because Week 2 is unknown.",
            question: "Can you report 5 as the full three-week total?", answer: "No. You can report a known subtotal of 5 and explain that one week's data is missing."
          },
          {
            title: "Check for values that do not make sense",
            explanation: ["Some data has obvious rules. A count of completed projects cannot normally be negative. A missing column heading or a value in the wrong unit is also a warning.", "Don't silently delete suspicious data. Mark it for checking and keep a note explaining any correction."],
            example: "Week 1: 3\nWeek 2: -4  <- check this entry\nWeek 3: 2",
            walkthrough: "The negative count should be investigated. We cannot responsibly replace it with 0 without evidence.",
            question: "Should you automatically change -4 to 4?", answer: "No. Ask about the original record and document the correction."
          }
        ],
        project: {
          title: "Project: Clean a club dataset",
          steps: ["Create a table for four fictional weeks.", "Give every column a meaningful heading.", "Include one intentionally missing value and one obviously inconsistent value.", "Mark which entries need investigation and explain why.", "Write a known subtotal without pretending it is a complete total."],
          review: "The table should distinguish observed zero from missing information and document every potential correction."
        }
      },
      {
        slug: "averages-and-comparisons",
        title: "Unit 3 — Totals, averages and comparisons",
        outcome: "Calculate a mean, identify range and describe trends without confusing different measures.",
        preparation: "You should know how to add, subtract and divide small numbers.",
        concepts: [
          {
            title: "The mean is one kind of average",
            explanation: ["To calculate the mean, add all valid numbers and divide by how many values there are. Keep the unit in your answer.", "The mean can help compare periods, but it may hide unusually high or low values."],
            example: "Counts: 2, 4, 6\nTotal = 12 projects\nMean = 12 / 3 = 4 projects per week",
            walkthrough: "There are three known values. Dividing their total by 3 gives a mean of 4 projects per week.",
            question: "What is the mean of 1, 3 and 5?", answer: "3, because (1 + 3 + 5) / 3 = 3."
          },
          {
            title: "Find the range",
            explanation: ["The range shows how spread out the values are. Subtract the lowest value from the highest value.", "Two datasets can have the same mean but different ranges; this is why one number rarely tells the whole story."],
            example: "A: 3, 3, 3 => mean 3, range 0\nB: 1, 3, 5 => mean 3, range 4",
            walkthrough: "Both datasets have mean 3. The second changes much more from one observation to another.",
            question: "What is the range of 2, 7 and 4?", answer: "5, because 7 - 2 = 5."
          },
          {
            title: "Be careful when values are missing",
            explanation: ["A mean based on two observed weeks is not necessarily the mean for all three weeks. Say how many observations were used.", "A careful report would say 'the mean for the two recorded weeks' instead of pretending the missing week had zero projects."],
            example: "Week 1: 2\nWeek 2: missing\nWeek 3: 4\nRecorded mean = (2 + 4) / 2 = 3",
            walkthrough: "This is the mean of recorded weeks only. The three-week mean cannot be determined without Week 2.",
            question: "Why shouldn't we divide by 3 in this example?", answer: "The third value is unknown; dividing by 3 would treat missing data as though it were included."
          }
        ],
        project: {
          title: "Project: Compare two fictional clubs",
          steps: ["Make two four-week datasets with valid counts.", "Calculate the total and mean for each club.", "Find the highest and lowest values and range for each.", "Write two sentences comparing the clubs without claiming a cause.", "Explain whether one high week could be hiding differences."],
          review: "All calculations must show the data and correct units, and the conclusion must match what is actually measured."
        }
      },
      {
        slug: "charts-and-reporting",
        title: "Unit 4 — Make and explain a clear chart",
        outcome: "Choose an appropriate bar chart, label axes and write a useful short explanation.",
        preparation: "Use your dataset from Unit 3. You can draw the chart by hand or use a spreadsheet.",
        concepts: [
          {
            title: "Choose a chart that fits the question",
            explanation: ["A bar chart helps compare counts between categories such as weeks or clubs. Each bar represents one category.", "Keep the categories in a meaningful order and use equal spacing. For counts, a zero baseline is usually important so differences are not exaggerated."],
            example: "Projects finished\nWeek 1 | ### (3)\nWeek 2 | ##### (5)\nWeek 3 | ## (2)",
            walkthrough: "Each # represents one project. The Week 2 bar is longer because 5 is larger than 3 and 2.",
            question: "Why should a bar chart of counts usually start at zero?", answer: "Starting above zero can exaggerate differences in bar heights."
          },
          {
            title: "Use labels that answer questions",
            explanation: ["A chart needs a title, category labels and a clear measurement unit. Someone should understand what was counted without guessing.", "For example, use 'Projects completed by week' as the title, Week on the horizontal axis and Projects completed on the vertical axis."],
            example: "Title: Projects completed by week\nX-axis: Week\nY-axis: Number of completed projects",
            walkthrough: "The viewer can identify both what is compared and what the numbers measure.",
            question: "What is missing if the vertical axis simply says 'Amount'?", answer: "It does not explain the unit or what was counted."
          },
          {
            title: "Interpret without inventing causes",
            explanation: ["A chart describes what happened in the recorded data, not automatically why it happened. Identify the highest, lowest and any clear changes.", "Avoid claims such as 'Week 2 was higher because members worked harder' unless you have evidence about their effort."],
            example: "The club finished the most projects in Week 2 (5) and the fewest in Week 3 (2). The chart alone does not explain why.",
            walkthrough: "This statement describes the observed counts accurately and avoids unsupported explanations.",
            question: "Can a three-week chart prove why a count rose?", answer: "No. More information is needed to identify causes."
          }
        ],
        project: {
          title: "Project: Publish a small club report",
          steps: ["Select three or four fictional weekly counts.", "Make a bar chart by hand or with spreadsheet software.", "Add a title, labels and an appropriate zero baseline.", "Write a two-sentence summary mentioning the highest and lowest count.", "Add one sentence describing what the chart cannot tell you."],
          review: "A reader should understand the chart's categories and units and reproduce the conclusions from the recorded values."
        }
      }
    ]
  }
];

export const getCourse = (pathway: string) => courses.find((course) => course.pathway === pathway);
