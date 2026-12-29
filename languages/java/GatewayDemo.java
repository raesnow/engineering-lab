import java.io.IOException;
import java.util.*;
import java.util.concurrent.*;

public class GatewayDemo {
    record Model(String id, Set<String> capabilities) {
        Model {
            capabilities = Set.copyOf(capabilities);
        }
    }

    sealed interface Result permits Success, Failure {}
    record Success(String id, String text) implements Result {}
    record Failure(String id, String reason) implements Result {}

    @FunctionalInterface
    interface Adapter {
        String call(Model model) throws IOException, InterruptedException;
    }

    static Result invoke(Model model, Adapter adapter) throws InterruptedException {
        try {
            return new Success(model.id(), adapter.call(model));
        } catch (IOException e) {
            return new Failure(model.id(), e.getMessage());
        }
    }

    static String describe(Result result) {
        return switch (result) {
            case Success(var id, var text) -> id + " 成功 " + text;
            case Failure(var id, var reason) -> id + " 失败 " + reason;
        };
    }

    // 三轮使用同一批任务。所有结果都由主线程读取，按提交顺序打印。
    static void run(String label, ExecutorService executor, List<Model> models,
                    Adapter adapter) throws InterruptedException, ExecutionException {
        long start = System.nanoTime();
        try (executor) {
            List<Future<Result>> futures = new ArrayList<>();
            for (Model model : models) {
                futures.add(executor.submit(() -> invoke(model, adapter)));
            }
            List<Result> results = new ArrayList<>();
            for (var future : futures) {
                results.add(future.get());
            }
            long millis = (System.nanoTime() - start) / 1_000_000;
            System.out.println(label + " 耗时 " + millis + " ms");
            results.stream().map(GatewayDemo::describe).forEach(System.out::println);
        }
    }

    public static void main(String[] args) throws Exception {
        var source = new HashSet<>(Set.of("text", "tools"));
        var a = new Model("A", source);
        source.clear(); // 检查防御性复制
        assert a.capabilities().contains("tools");
        var models = List.of(a, new Model("B", Set.of("text")),
                new Model("C", Set.of("tools")), new Model("D", Set.of("tools")),
                new Model("E", Set.of("tools")));
        var selected = models.stream()
                .filter(m -> m.capabilities().contains("tools"))
                .toList();
        assert selected.stream().map(Model::id).toList().equals(List.of("A", "C", "D", "E"));
        System.out.println("入选 " + selected.stream().map(Model::id).toList());

        // 仅模拟等待和一次可预期的网络故障，不访问外部服务。
        Adapter mock = model -> {
            Thread.sleep(200);
            if ("D".equals(model.id())) throw new IOException("模拟超时");
            return "OK";
        };
        run("固定线程池（2 个线程）", Executors.newFixedThreadPool(2), selected, mock);
        run("每任务一个虚拟线程", Executors.newVirtualThreadPerTaskExecutor(), selected, mock);
        run("固定线程池（4 个线程）", Executors.newFixedThreadPool(4), selected, mock);
    }
}
