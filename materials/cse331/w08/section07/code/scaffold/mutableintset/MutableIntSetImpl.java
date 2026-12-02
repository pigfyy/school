package mutableintset;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * An integer List-backed implementation of MutableIntSet.
 */
public class MutableIntSetImpl implements MutableIntSet {

  private static final boolean SLOW_CHECKS_ENABLED = false;

  // We store the set as a List
  private final List<Integer> elems;

  /* <This implementation will use a List<Integer> for elements. Document your AF/RI below.> */
  // AF: obj = elems
  // RI:
  //   1. elems != null
  //   2. for every i, elems.get(i) != null
  //   3. elems contains no 2 integers with the same value

  /* <Write a checkRep to ensure your code maintains the representation invariant.> */
  /**
   * Checks that all representation invariants hold
   * @throws IllegalStateException if the representation invariant is violated
   */
  private void checkRep() {
    if (this.elems == null) {
      throw new IllegalStateException("RI violated: elems is null");
    }
    // O(N^2) time, turn off in production
    if (SLOW_CHECKS_ENABLED) {
      int size = elems.size();
      for (int i = 0; i < size; i++) {
        if (elems.get(i) == null) {
          throw new IllegalStateException("RI violated: elems cannot contain null elements");
        }
        for (int j = i + 1; j < size; j++) {
          if (elems.get(i).equals(elems.get(j))) {
            throw new IllegalStateException("RI violated: elems contains a duplicate");
          }
        }
      }
    }
  }

  /**
   * Constructs an empty MutableIntSetImpl
   */
  public MutableIntSetImpl() {
    this(new ArrayList<>());
  }

  /* <Implement a constructor that takes in a List **without** causing rep exposure!> */
  /**
   * Do NOT use in spec tests!!!
   * Constructs a MutableIntSetImpl with all elements in elems
   * @param elems the elements to copy in
   * @requires elems != null, elems does not contain integers with duplicate values
   */
  public MutableIntSetImpl(List<Integer> elems) {
    if (elems == null) {
      throw new IllegalArgumentException("elems cannot be null");
    }
    int size = elems.size();
    for (int i = 0; i < size; i++) {
      if (elems.get(i) == null) {
        throw new IllegalArgumentException("elems cannot contain null elements");
      }
      for (int j = i + 1; j < size; j++) {
        if (elems.get(i).equals(elems.get(j))) {
          throw new IllegalArgumentException("elems cannot contain duplicates");
        }
      }
    }
    this.elems = new ArrayList<>(elems);
    checkRep();
  }

  public boolean contains(int n) {
    checkRep();
    return elems.contains(n);
  }

  public void add(int n) {
    checkRep();
    if (!this.contains(n)) {
      elems.add(n);
    }
    checkRep();
  }

  public boolean remove(int n) {
    checkRep();
    for (int i = 0; i < elems.size(); i++) {
      if (elems.get(i) == n) {
        elems.remove(i);
        checkRep();
        return true;
      }
    }
    checkRep();
    return false;
  }

  public int size() {
    checkRep();
    return elems.size();
  }

  public String toString() {
    return elems.toString();
  }

  public List<Integer> getSetAsListForTestingDoNotCallOrElse() {
    return Collections.unmodifiableList(elems);
  }
}
