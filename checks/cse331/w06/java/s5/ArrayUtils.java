import java.util.Arrays;

public class ArrayUtils {
    /**
     * Replaces duplicate elements in an array with 0.
     *
     * @requires arr != null and every element in arr is positive.
     * @modifies arr
     * @effects For every index i, if arr[i] originally appeared at
     * an earlier index, then arr[i] is replaced with 0. Otherwise,
     * arr[i] remains unchanged. For either case, the array's
     * length does not change.
     */
    public static void removeDuplicates(int[] arr) {
        for (int i = 0; i < arr.length; i++) {
            boolean duplicate = false;

            for (int j = 0; j < i; j++) {
                if (arr[i] == arr[j]) {
                    duplicate = true;
                    break;
                }
            }

            if (duplicate) {
                arr[i] = 0;
            }
        }
    }

    public static void main(String[] args) {
        for (String s : args) {
            int[] arr = s.isEmpty() ? new int[0] : Arrays.stream(s.split(",")).mapToInt(Integer::parseInt).toArray();
            removeDuplicates(arr);
            System.out.println(Arrays.toString(arr));
        }
    }
}
