ifeq ($(OS),Windows_NT)
    SEP := ;
else
    SEP := :
endif

TEST_SOURCES := $(wildcard mutableintset/*Test.java mutableintset/*Tests.java)
SOURCES := $(filter-out $(TEST_SOURCES),$(wildcard mutableintset/*.java numbers/*.java))

SUBMISSION_FILES := \
    mutableintset/MutableIntSetImpl.java \
    mutableintset/MutableIntSetSpecTest.java \
    mutableintset/MutableIntSetImplTest.java \
    numbers/FavoriteNumbersApp.java \
    $(wildcard static/*) \
    REFLECTION.txt

.PHONY: compile run test bench bench-quick clean submission

compile:
	javac -d . $(SOURCES)

run: compile
	java numbers.FavoriteNumbersApp

test: compile
	javac -d . -cp "lib/*$(SEP)." $(TEST_SOURCES)
	java -cp "lib/*$(SEP)." org.junit.platform.console.ConsoleLauncher execute --scan-classpath --classpath .

# Run the microbenchmark. -Xmx4g is needed for the 10M-entry row.
bench: compile
	java -Xmx4g -cp "lib/*$(SEP)." mutableintset.Benchmark

# Skip the 10M-entry row so the run takes ~5s on a modern laptop.
bench-quick: compile
	java -Xmx4g -cp "lib/*$(SEP)." mutableintset.Benchmark --quick

clean:
	rm -rf mutableintset/*.class numbers/*.class submission.zip

submission:
	rm -f submission.zip
	zip submission.zip $(SUBMISSION_FILES)
