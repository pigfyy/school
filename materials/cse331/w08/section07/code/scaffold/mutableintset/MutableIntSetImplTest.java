package mutableintset;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import java.util.*;

/**
 * These tests are for you to be able to test things that are implementation specific and therefore not behavior
 * specifed by the spec such as defensive programming. Note that we will NOT be grading these on assignments.
 */
public class MutableIntSetImplTest {

    @Test
    public void testConstructorNullListThrows() {
        // elems != null
        assertThrows(IllegalArgumentException.class, () ->
            new MutableIntSetImpl(null));
    }

    @Test
    public void testConstructorNullElementThrows() {
        // for every i, elems.get(i) != null
        List<Integer> withNull = new ArrayList<>(Arrays.asList(332, null, 223));
        assertThrows(IllegalArgumentException.class, () ->
            new MutableIntSetImpl(withNull));
    }

    @Test
    public void testConstructorDuplicatesThrows() {
        // elems contains no 2 integers with the same value
        assertThrows(IllegalArgumentException.class, () ->
            new MutableIntSetImpl(List.of(331, 332, 331)));
    }


    @Test
    public void testConstructorIsolatesInput() {
        // mutating the original list after construction must not affect the set
        List<Integer> input = new ArrayList<>(List.of(331, 332, 333));
        MutableIntSetImpl s = new MutableIntSetImpl(input);
        input.add(334);
        assertFalse(s.contains(334));
        assertEquals(3, s.size());
    }

    @Test
    public void testGetSetAsListIsUnmodifiable() {
        MutableIntSetImpl s = new MutableIntSetImpl(List.of(331, 332));
        List<Integer> view = s.getSetAsListForTestingDoNotCallOrElse();
        assertThrows(UnsupportedOperationException.class, () ->
            view.add(333));
    }

    @Test
    public void testRemove() {
        // tests remove works
        MutableIntSetImpl s = new MutableIntSetImpl();
        s.add(331);
        assertTrue(s.remove(331));
        assertEquals(0, s.size());
    }

    @Test
    public void testValidStateDoesNotThrow() {
        assertDoesNotThrow(() -> {
            MutableIntSetImpl s = new MutableIntSetImpl(List.of(331, 332, 333));
            s.add(334);
            s.remove(331);
        });
    }
}
