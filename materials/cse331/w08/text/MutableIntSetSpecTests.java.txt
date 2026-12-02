package mutableintset;

import org.junit.jupiter.api.*;
import static org.junit.jupiter.api.Assertions.*;
import java.util.*;

/**
 * These are the spec tests for MutableIntSet. Note that while we still use the same testing heuristics coverage,
 * these tests should ONLY test behavior guaranteed by the spec! Therefore, these should not test things like
 * defensive programming for @requires clauses as that behavior is not guaranteed by the spec. Instead, those should
 * go in the implementation tests.
 * 
 * Since these tests only test behavior guaranteed by the spec, these should work on any correct implementation of the
 * MutableIntSet ADT.
 */
public class MutableIntSetSpecTests {

  @Test
  public void testAdd() {
    MutableIntSet set1 = new MutableIntSetImpl();
    // 0 iterations (empty)
    set1.add(331);
    assertTrue(set1.contains(331));

    // 1 iteration (331)
    set1.add(332);
    assertTrue(set1.contains(332));

    // many iterations
    set1.add(333);
    assertTrue(set1.contains(333));

    assertEquals(3, set1.size());
  }

  @Test
  public void testAddDuplicate() {
      MutableIntSet set1 = new MutableIntSetImpl();

      set1.add(331);
      assertEquals(1, set1.size());

      set1.add(331);
      assertEquals(1, set1.size());
      assertTrue(set1.contains(331));
  }

  @Test
  public void testContains() {
      MutableIntSet set1 = new MutableIntSetImpl();
      assertFalse(set1.contains(331)); 

      set1.add(331);
      set1.add(332);
      assertTrue(set1.contains(331));
      assertTrue(set1.contains(332));
      assertFalse(set1.contains(333));
  }

  @Test
  public void testRemove() {
      MutableIntSet set1 = new MutableIntSetImpl();
      // 0 iteration (empty)
      assertFalse(set1.remove(331));
      set1.add(331);

      // 1 iteration
      assertTrue(set1.remove(331));
      assertEquals(List.of(), set1.getSetAsListForTestingDoNotCallOrElse());

      set1.add(332);
      set1.add(333);
      set1.add(334);

      // many iterations and branch coverage
      assertTrue(set1.remove(334));
      assertEquals(List.of(332, 333), set1.getSetAsListForTestingDoNotCallOrElse());
  }

  @Test
  public void testSize() {
    // Full statement coverage
    MutableIntSet set1 = new MutableIntSetImpl();
    assertEquals(0, set1.size());
    // 2nd test to fulfill 2+ tests requirement
    set1.add(332);
    set1.add(331);
    set1.add(333);
    assertEquals(3, set1.size());
  }
}
