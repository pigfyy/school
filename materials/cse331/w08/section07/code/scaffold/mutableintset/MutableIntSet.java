package mutableintset;

import java.util.List;

/**
 * Represents a **mutable** integer set, or a collection of distinct integers.
 */
public interface MutableIntSet {
  /**
   * Determines whether n is in the set.
   * @param n the number to look for in the set
   * @return true if n is in the set, false otherwise
   */
  public boolean contains(int n);

  /**
   * Adds n to the set if not already present.
   * @param n the number to add to the new set.
   * @modifies obj
   * @effects obj is unchanged if obj_0 contains n
   *          obj = n and obj_0 otherwise
   */
  public void add(int n);

  /**
    * Removes the desired int from the set. Returns true if successful,
    * false if the int isn't in this set.
    * @param n The int to remove.
    * @modifies obj
    * @effects if obj_0 contains n, obj = obj_0 with n removed.
    *          If obj_0 does not contain n, obj = obj_0.
    * @return true if obj_0 contains n, false otherwise.
    */
  public boolean remove(int n);

  /**
   * Returns the size of this set
   * @return the number of elements contained in this set
   */
  public int size();

  /**
   * Returns a string representation of the set
   * @return a string representation fo the set
   */
  public String toString();

  /**
   * Returns a List representation of this set. WARNING: This should only
   * be called for testing purposes!
   * @return a list representation of this set
   */
  public List<Integer> getSetAsListForTestingDoNotCallOrElse();
}
