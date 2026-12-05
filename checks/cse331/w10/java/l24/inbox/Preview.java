public class Preview {
    public static void main(String[] args) {
        Inbox inbox = new Inbox();
        inbox.add("hi");
        inbox.add("lunch?");
        for (String m : inbox) {
            System.out.println("preview: " + m);
        }
        System.out.println(inbox.size() + " unread");
    }
}
