# Section 8 - Client Server Debugging
> **Note**: If you are working on this in VSCode, you can render the Markdown for this readme by using the command ">Markdown: Open Preview" in the search bar at the top

## `My Favorite Numbers` Webapp
Today, we will be working with the `My Favorite Numbers` webapp! It uses our `MutableIntSet` ADT from previous sections but now gives us a "state-of-the-art" UI to let us track which numbers are our favorite! However, the webapp is currently buggy and we need your help to fix it! Here's some information about the structure of the codebase to help you get started:
- The webapp uses the JDK built-in `HttpServer`, as in Lectures 9 and 12; Javalin is not required
- The Java backend is called `FavoriteNumbersApp.java` and is located in the `numbers` directory
- The HTML is not stored in a template like in HW Inventory++ but is now in its own file called `index.html` in the `static` directory
- The frontend now uses JavaScript to dynamically modify the HTML in the client side rather than in the server side. The JavaScript is also in the `static` directory in the `index.js` file.
- You can start the application using `make run` from the directory containing the `Makefile`. This needs only a JDK, as in Lecture 9. The `make test` command still needs JUnit libraries in `lib/`.

## Debugging with a Client and Server
Debugging with a client and server is quite different to the traditional debugging you've done before. It can often be difficult to figure out where to start so here's a few tips to help get you started:
- After opening up the application in your browser at `localhost:7070`, the first thing you should do is open up the developer tools in the web page
  - Note that how you actually open up the developer tools can change depending on the browser and operating system. `ctrl + shift + i` may work on Windows and `cmd + option + i` may work on Mac. Alternatively, you can often right click inside of the page and click the "inspect element" option
- Once you have the developer tools open, the two main tabs of interest are the "Console" and the "Network" tabs
  - Console: The console holds the output from your JavaScript application. This can be either from `console.log` statements or any errors in the JavaScript code
  - Network: The network tab tracks requests and replies between the client and the server. Lots of useful information can be found here such as the type of request (GET, POST, ...), the returned status code (200 for OK, 404 for not found, ...), the request payload (information contained in the request), the information in the response, and much more. We highly recommend that you mess around with this a bit to see what you can find!
- If you would like to know more about what is going on in your application, add print statements!
  - In JavaScript, add `console.log` statements. These will show up in the console tab of the developer tools in your browser
  - In Java, add `System.out.println` statements and these will show up in the terminal you used `make run` in to start your application
- More information is additionally located in the section slides

# Windows Users

If you do not have `make` installed, you can compile and run the app as follows:

```
javac -d . mutableintset/MutableIntSet.java mutableintset/MutableIntSetImpl.java numbers/FavoriteNumbersApp.java
java numbers.FavoriteNumbersApp
```