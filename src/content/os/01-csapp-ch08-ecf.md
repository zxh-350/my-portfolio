---
title: "CSAPP 第 8 章：异常控制流（ECF）"
chapter: "Ch.8"
order: 1
status: "进行中"
date: 2026-12-01
updated: 2026-12-13
summary: "异常四分类、fork/execve/wait、僵尸与孤儿进程、写时复制与信号基础，附进程生命线与动手实验。"
tags: ["CSAPP", "进程", "信号", "系统编程"]
---

> 本文记录我自学 CSAPP（15-213）第 8 章「异常控制流（Exceptional Control Flow, ECF）」的完整过程：B 站视频 + 手写笔记 + AI 辅助考察与批改 + 知识谱系构建。面向零基础学习者，所有概念均给出直觉类比与底层机制的双层解释。

## 一、学习路径与视频指引

### 1.1 零基础学习策略

不用刷完所有 Lab，重点攻克四个章节——它们构成「程序如何在操作系统里活着」的完整图景：

- **第 8 章（异常控制流 / 进程）**：程序与操作系统的边界
- **第 9 章（虚拟内存）**：地址翻译与页 fault 的底层原理
- **第 10 章（系统级 I/O）**：一切 I/O 的最小公共接口
- **第 12 章（并发编程）**：多进程 / 多线程协作

**前置最小跳板**（无需从头补前 7 章）：

1. 能读懂 / 写基本 C 语言（指针、结构体、malloc/free）
2. 具备基础 Linux 命令行能力（cd、ls、编译 .c 文件）
3. 知道「系统调用」概念——用户程序请求内核帮忙的接口（fork、read、write）

**学习顺序建议**：第 10 章（最友好）→ 第 8 章（结合 fork/wait）→ 第 12 章（并发）→ 第 9 章（穿插补充底层）。

### 1.2 视频分 P 对照（B 站精校版 BV1iW411d7hd）

| 章节 | 分 P | 对应 Lecture |
|---|---|---|
| 第 10 章 系统级 I/O | P17 | Lecture 16 System Level I/O |
| 第 8 章 异常控制流（ECF） | P15、P16 | Lecture 14 Exceptions & Processes；Lecture 15 Signals |
| 第 9 章 虚拟内存 | P18、P19 | Lecture 17 Concepts；Lecture 18 Systems |
| 第 12 章 并发编程 | P24、P25、P26 | Lecture 23 / 24 / 25 并发与同步 |

> ⚠️ 原视频 L14 对应的分 P 是 Linking（静态链接），要找 ECF 请从 **P15** 开始看。

---

## 二、ECF 核心概念：程序如何被操作系统「接管」

### 2.1 控制流与 ECF 的必要性

- **控制流（Control Flow）**：CPU 执行指令序列的过程。
- **用户态内部的控制流**：依靠 jumps（跳转）、branches（分支）、call/return（过程调用），在用户代码内部打转。
- **ECF 的必要性**：程序需要与外界交互（读写文件、网络）或处理突发状况（除零错误）。这需要硬件和操作系统介入，实现控制权转移。
- **Exception（异常）的作用**：将控制权从用户代码（User code）转移到操作系统内核（Kernel code）。

### 2.2 什么是「用户态内部」？

一句话概括：你写的应用程序被允许运行、且只能在自己的「一亩三分地」里干活的受限环境。

- **能力边界**：只能做纯计算、逻辑控制、栈内操作；**无法直接操作硬件**（读磁盘）、**无法访问其他进程内存**。
- **安全保障**：程序 Bug 写炸了只会导致自身进程崩溃（Segmentation Fault），不会拖垮系统。
- **打破沙盒的唯一途径**：通过**系统调用**（fork、open）产生异常，陷入**内核态**，让操作系统代劳。

### 2.3 底层机制：异常表（软硬结合）

异常由**硬件**和**软件（OS）**共同实现：硬件负责捕获事件、保存当前程序计数器（RIP）；OS 负责提供处理代码。

- 系统为每种事件分配唯一的**异常号（Exception number k）**。
- 内核维护一个指针数组（**异常表 Exception Table / Interrupt Vector**），索引 k 对应 **handler k** 的代码地址。
- 异常号来源：同步异常由硬件固定映射（除零=0、非法指令=6、缺页=14、syscall 走固定入口）；中断由设备经中断控制器上报向量号。
- 发生事件时，硬件查表并直接跳转到对应 handler 执行。

---

## 三、异常的返回行为：I_current 与 I_next

> **核心纠正**：这两种返回，内核都没有「给你权限」让你接着干，而是「内核帮你把活干完了」或「帮你把卡住的问题修好了」。

### 3.1 返回下一条指令（return to I_next）

- **对应场景**：Trap（陷阱，如系统调用）或 Interrupt（中断）。
- **干了什么**：当前指令（如 syscall）只是个「传话的」，内核接手把真正的活干完（比如执行了 fork）。
- **结果**：内核将 PC 指向 syscall 的下一条指令，程序继续往下走。

### 3.2 返回当前指令（return to I_current）

- **对应场景**：Fault（故障，如缺页异常 Page Fault）。
- **干了什么**：当前指令真的想干实事（如读取内存），但硬件条件不具备（数据在硬盘上）。内核悄悄把数据从硬盘搬进内存。
- **结果**：内核将 PC 指回抛错的当前指令，程序重试这条指令，顺利通过。

### 3.3 终止（Abort）

对应致命的硬件错误或非法指令：内核直接杀掉该进程，不返回任何指令。

---

<figure class="my-6">
  <svg viewBox="0 0 720 270" width="100%" role="img" aria-label="异常表软硬协作与返回路径示意图" style="display:block;box-sizing:border-box;max-width:100%;height:auto;border:1px solid var(--color-ink-800);border-radius:var(--radius-card);background:var(--surface-card);padding:12px;">
    <defs>
      <marker id="ecf-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--color-accent)" />
      </marker>
      <marker id="ecf-arr-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--text-body)" />
      </marker>
    </defs>
    <rect x="16" y="24" width="176" height="148" rx="8" fill="var(--surface-subtle)" stroke="var(--color-ink-800)" stroke-width="1.2" />
    <text x="30" y="48" font-size="11" font-family="var(--font-mono)" fill="var(--color-accent)">USER MODE · 用户态</text>
    <rect x="30" y="64" width="148" height="36" rx="5" fill="var(--surface-card)" stroke="var(--color-ink-700)" stroke-width="1" />
    <text x="104" y="86" text-anchor="middle" font-size="13" font-weight="600" fill="var(--text-strong)">I_current（触发指令）</text>
    <rect x="30" y="114" width="148" height="36" rx="5" fill="var(--surface-card)" stroke="var(--color-ink-800)" stroke-width="1" />
    <text x="104" y="136" text-anchor="middle" font-size="13" fill="var(--text-body)">I_next（下一条指令）</text>
    <rect x="248" y="24" width="194" height="148" rx="8" fill="var(--surface-subtle)" stroke="var(--color-accent)" stroke-width="1.5" />
    <text x="262" y="48" font-size="11" font-family="var(--font-mono)" fill="var(--color-accent)">HARDWARE · 硬件查表</text>
    <text x="262" y="74" font-size="13" font-weight="600" fill="var(--text-strong)">1. 捕获事件 → 异常号 k</text>
    <text x="262" y="96" font-size="12" fill="var(--text-body)">2. 保存当前 RIP / 状态</text>
    <text x="262" y="118" font-size="12" fill="var(--text-body)">3. 查 Exception Table[k]</text>
    <text x="262" y="140" font-size="12" fill="var(--text-body)">4. 切换至内核态跳转</text>
    <rect x="498" y="24" width="206" height="148" rx="8" fill="var(--surface-subtle)" stroke="var(--color-ink-800)" stroke-width="1.2" />
    <text x="512" y="48" font-size="11" font-family="var(--font-mono)" fill="var(--color-accent)">KERNEL MODE · 内核态</text>
    <text x="512" y="76" font-size="13.5" font-weight="600" fill="var(--text-strong)">Handler k（OS 处理）</text>
    <text x="512" y="100" font-size="12" fill="var(--text-body)">· Trap / Interrupt → 返 I_next</text>
    <text x="512" y="122" font-size="12" fill="var(--text-body)">· Fault（可修复）→ 重试 I_current</text>
    <text x="512" y="144" font-size="12" fill="var(--text-body)">· Abort / 不可修复 → 终止进程</text>
    <line x1="192" y1="82" x2="244" y2="82" stroke="var(--color-accent)" stroke-width="1.6" marker-end="url(#ecf-arr)" />
    <text x="218" y="74" text-anchor="middle" font-size="11" fill="var(--text-body)">异常</text>
    <line x1="442" y1="98" x2="494" y2="98" stroke="var(--color-accent)" stroke-width="1.6" marker-end="url(#ecf-arr)" />
    <text x="468" y="90" text-anchor="middle" font-size="11" fill="var(--text-body)">跳转</text>
    <path d="M 600 172 L 600 208 L 104 208 L 104 176" fill="none" stroke="var(--text-body)" stroke-width="1.3" stroke-dasharray="5 4" marker-end="url(#ecf-arr-muted)" />
    <text x="352" y="200" text-anchor="middle" font-size="12" fill="var(--text-strong)">返回用户态：由异常类型决定回到 I_current（重执行）或 I_next（继续）</text>
    <text x="16" y="246" font-size="12" fill="var(--text-body)">关键点：异常是软硬协作——硬件负责保存现场与查表跳转，OS 内核提供 Handler 并在结束后恢复上下文。</text>
  </svg>
</figure>

## 四、异常的完整分类体系

按**触发来源**分两大类：看麻烦是「自己惹的」（同步）还是「外面来的」（异步）。

### 4.1 先分清「同步 / 异步」

- **同步异常**：执行指令**自己**造成的。同样程序再跑一遍，同样的事会在**同一个地方**再次发生（可复现）。
- **异步异常**：**外部**事件随时插进来，与「CPU 正在执行哪条指令」**毫无关系**。

### 4.2 中断（Interrupt）：外部敲门

CPU 芯片上有一根专门的「通知线路」，叫**中断引脚（interrupt pin）**。外部设备想叫 CPU，就把这根线拉成高电平——相当于按门铃。

**例一：磁盘控制器（DMA 完成通知）**。CPU 让磁盘「把数据拷到内存」（DMA，直接内存访问——磁盘自己搬，不用 CPU 陪跑）。磁盘搬完后按门铃：「我搬完了」。CPU 处理一下（唤醒等待数据的程序），然后回到刚才那条指令的下一条继续。

**例二：定时器中断（最重要的知识点）**：

- 主板上有个小闹钟，每隔几毫秒「响一次」，每次触发一个**特殊异常号**的中断。
- **为什么必须有它？** 没有闹钟的世界：一个 `while(1)` 死循环会让 CPU 永远执行它，操作系统再也没机会插手。
- 有了定时器中断，内核每隔几毫秒就能**强制拿回一次控制权**，决定「要不要换个程序跑」。这就是**抢占式多任务**的硬件底座。

### 4.3 四分类总表

| 类别 | 同步/异步 | 触发原因 | 返回行为 | 典型例子 |
|---|---|---|---|---|
| **Interrupt 中断** | 异步 | 处理器**外部**硬件状态变化（经中断引脚通知） | 返回 I_next | 定时器、磁盘控制器完成 DMA |
| **Trap 陷阱** | 同步 | **故意的**（intentional） | 返回 I_next | 系统调用 syscall |
| **Fault 故障** | 同步 | 无意但**可能可恢复** | 可修复→重新执行 I_current；不可修复→abort | 缺页 page fault、保护故障、除零 |
| **Abort 终止** | 同步 | 无意且**不可恢复** | 不返回，杀进程 | 非法指令、奇偶校验错误、机器检查 |

---

## 五、同步异常三兄弟：Trap / Fault / Abort

区分它们的关键：**① 故意还是无意？② 能不能救回来？**

### 5.1 Trap（陷阱）＝ 系统调用

程序在用户态「沙盒」里不能碰磁盘，于是故意执行一条 syscall 指令——**故意踩坑，主动求内核帮忙**。比喻：餐厅里你不能自己进后厨，只能举手叫服务员（内核）。服务员做完菜端出来，你从「举手之后」的地方继续。所以 Trap 永远返回 I_next。

> **系统调用的参数传递约定**：syscall 指令本身**不带任何操作数**。程序需先把**系统调用号放进 %rax**，参数依次放 %rdi、%rsi、%rdx，然后才执行 syscall——全靠约定。

### 5.2 Fault（故障）：无意踩坑，但也许能补

执行某条指令时条件不满足（最典型：要读的数据不在内存里）。比喻：你伸手去抽屉拿文件，发现文件还在仓库。管理员默默去仓库把文件放进抽屉，然后拍拍你：「好了，**再拿一次**」——所以 Fault 修复后返回 I_current，重新执行同一条指令。

**Fault 的双面性**：Fault 是一类异常的统称，**同一机制，结局二选一**——修得好就重执行，修不好就升级为 Abort。判断权在内核 handler 里。

- **可恢复**：缺页故障 page fault——页在磁盘上，合法但不在内存。
- **不可恢复**：保护故障 protection fault——访问分配内存之外，或往只读页写数据。

### 5.3 Abort（终止）：救不了，直接杀

无意且不可恢复：非法指令、奇偶校验错误、机器检查。内核不修了，直接终结进程。

---

## 六、两个经典案例：a[500] 与 a[5000]

```c
int a[1000];
main()
{
    a[500]  = 13;   /* 合法：page fault → 修复 → 重新执行 */
    a[5000] = 13;   /* 非法：page fault → 无法修复 → SIGSEGV */
}
```

**关键洞察：两者触发的异常完全相同（page fault），分岔点在 handler 内部。**

### 6.1 逐步对比

| 步骤 | a[500] = 13（可恢复 fault） | a[5000] = 13（不可恢复 fault） |
|---|---|---|
| CPU 执行 movl 写内存 | 触发 page fault | 触发 page fault |
| 硬件查异常表，跳 handler | ✓ | ✓ |
| handler 检查地址 | **合法**（在数组范围内），只是那一页还在磁盘上 | **非法**（数组大小 1000，下标 5000 早已出界） |
| handler 动作 | 把那一页从磁盘拷进内存 | 放弃，给进程发 **SIGSEGV 信号** |
| 返回 | PC 指回 movl，重新执行一次，成功 | 不返回；进程收到 SIGSEGV，默认动作终止 |

### 6.2 两个容易被忽略的洞察

**洞察一：段错误不是硬件检测出来的**。硬件只知道「这页不在内存」，**是内核查账后发现这个地址根本不合法**。两段代码触发同一个异常，分岔发生在 handler 查完之后。

**洞察二：SIGSEGV 是「信号」，不是「异常」**。硬件层面只有异常（page fault）；内核判定无法恢复后，**主动发一个软件通知（信号）**给进程。这条线正是从 Lecture 14（异常）通往 Lecture 15（信号）的桥。

信号发送链条：`page fault → 内核判定地址非法 → 发送 SIGSEGV → 默认动作 = 终止进程（并 core dump）`。

### 6.3 心智模型：CPU、内核、信号的关系

> **CPU 是执行指令的手，内核是写了指令的人，信号是人和进程之间的信件——手既不知道信件内容，也从不写信。**

信号接收方是进程；进程在从内核返回用户态的前夕检查待处理信号。

---

## 七、第一批笔记（4 张）勘误与补遗

### 需要改正的错误

| 位置 | 笔记原文 | 修正 |
|---|---|---|
| 笔记 1 | 定时器 stop | 应为「定时器触发（goes off）」——周期性响起，不是被停止 |
| 笔记 2 | faults, re-execute \| aborts | 原意是「fault 类异常，**结局二选一**」，不是并列发生 |
| 笔记 4 | 发送 SIGSEGV 打印错误信息 | 正确链条：page fault → 内核判定非法 → 发 SIGSEGV → 默认动作=终止；打印是 shell 报的 |

### 课件简化带来的潜在误导

- **a[5000] 不一定立刻报错**：虚拟内存按页（4KB）分配，a[5000] 可能落进数组后面的其他合法页——写入「成功」，悄悄写坏别的数据。这就是缓冲区越界最阴险的原因。
- **浮点异常默认屏蔽**：x86 上 1.0/0.0 得 inf；真正给 SIGFPE 的是**整数除零**（1/0）。原理：IEEE 754 给浮点除零规定了合法答案（inf/NaN），有解就静默；整数无解才抛 #DE。

---

## 八、进程生命线：主线程序

用「程序从不存在到死亡」的时间线做主干，每个知识点挂在它**实际发生的时刻**上：

```c
/* demo.c —— 一条贯穿第 8/9 章的生命线 */
int a[1000];                     /* 站①  全局数组（BSS 段） */

int main() {
    a[500]  = 13;                /* 站②  第一次触碰：fault→修复→重执行 */
    a[5000] = 13;                /* 站③  三岔路口 */
    int *p = malloc(100);        /* 站④  用户态/内核态分界 */
    *p = 42;                     /* 站⑤  无异常：内核不在场 */
    write(1, "hi\n", 3);         /* 站⑥  trap：I/O 必须托付内核 */
    pid_t pid = fork();          /* 站⑦  进程复制 */
    if (pid == 0) execve(...);   /* 站⑧  进程换壳 */
    waitpid(pid, ...);           /* 站⑨  僵尸回收 */
    return 0;                    /* 站⑩  死亡与讣告 */
}
```

- **站⓪（时间零点之前）**：OS 初始化异常表（基址写入 IDTR）；定时器中断已响了几万次——抢占式调度的节拍器。
- **站①（加载）**：映射建立、物理页一页未给（demand paging 伏笔）。BSS 段首次触碰得到的是「按需调零页」——课件说「从磁盘调」是简化。
- **站②③④⑤⑥**：单个进程内部的事。
- **站⑦⑧⑨⑩**：进程与进程之间的事。

---

## 九、进程世界观精讲（第二批 6 张笔记）

### 9.1 进程的定义与两大关键抽象

- **Definition**: A process is an instance of a running program（进程是运行中程序的实例），和静态程序（program）不同。一个程序可对应多个进程（前台/后台）。
- 进程为每个程序提供两个关键抽象（幻觉）：
  - **① Logical control flow（逻辑控制流）**：每个程序似乎独占 CPU 和寄存器——实际由**上下文切换**实现。
  - **② Private address space（私有地址空间）**：每个程序似乎独占内存——实际由**虚拟内存**实现。

### 9.2 上下文切换的完整链条

```
定时器中断（硬件夺权）
  → 内核调度器决定「换人」
  → 上下文切换：
      ① 旧进程全部寄存器（通用寄存器/PC/状态/页表基址）
         存入内存中它的 context 档案袋（Linux: task_struct）
      ② 从新进程的档案袋载入寄存器值（含页表基址——私有地址空间幻觉换幕）
      ③ PC 指向新进程上次被打断处，继续
```

**与已学知识的焊接**：fault 时「硬件保存 PC」是保存**一条指令**的现场；上下文切换保存的是**一个进程**的完整现场——前者是零件，后者是整机。

### 9.3 进程状态的精确分层

| 视角 | 状态集合 |
|---|---|
| CSAPP 课件三状态 | Running（含就绪）/ Stopped / Terminated |
| 经典 OS 理论 | Running / **Ready（排队等 CPU）** / **Blocked（自愿等事件）** |
| 内核实现 | Running / Ready / Blocked / Stopped（被信号暂停）/ **Zombie（尸骸待收）** |

- **Running vs Ready**：在 CPU 上跑 vs 在队列里排队，切换点就是上下文切换。
- **Stopped ≠ Blocked**：Stopped 是被信号按了暂停键（SIGSTOP/SIGCONT）；Blocked 是自愿等事件。
- **Zombie**：进程已终止，但退出状态还没被父进程 waitpid 收走。

### 9.4 系统调用错误处理

- 出错时 Linux 系统级函数通常返回 **-1**，并设置全局变量 **errno** 指示原因。
- **Hard and fast rule**：必须检查每个系统级函数的返回值（仅返回 void 的函数例外）。

```c
if ((pid = fork()) < 0) {
    fprintf(stderr, "fork error: %s\n", strerror(errno));
    exit(1);
}
```

包装函数（wrapper）进一步简化：

```c
void unix_error(char *msg) {
    fprintf(stderr, "%s: %s\n", msg, strerror(errno));
    exit(1);
}

pid_t Fork(void) {
    pid_t pid;
    if ((pid = fork()) < 0)
        unix_error("fork error");
    return pid;
}
```

### 9.5 fork 返回值与进程终止

- **fork：一次调用两次返回**——父进程得子进程 PID（正数），子进程得 0，失败时**仅父进程**得 -1（子进程从未被创建）。
- **终止三原因**：① 收到默认动作为终止且未被捕获的信号；② main 返回；③ 显式调用 exit。
- **void exit(int status)**：调用一次，永不返回。

### 9.6 内核的运行方式

> **内核 = 借宿的寄生虫**：它不是一个正在运行的独立进程，始终在某些现有进程的上下文中运行——借宿在触发异常的那个进程里干活。干完活回原进程，或被调度换人。

---

## 十、第三批笔记答疑：fork / execve / 回收（16 张）

<figure class="my-6">
  <svg viewBox="0 0 720 280" width="100%" role="img" aria-label="进程生命线与僵尸孤儿回收机制图" style="display:block;box-sizing:border-box;max-width:100%;height:auto;border:1px solid var(--color-ink-800);border-radius:var(--radius-card);background:var(--surface-card);padding:12px;">
    <defs>
      <marker id="proc-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--color-accent)" />
      </marker>
    </defs>
    <text x="16" y="42" font-size="12" font-weight="600" fill="var(--text-strong)">父进程 (Parent)</text>
    <line x1="120" y1="38" x2="688" y2="38" stroke="var(--color-ink-700)" stroke-width="2" />
    <rect x="132" y="22" width="110" height="32" rx="6" fill="var(--surface-subtle)" stroke="var(--color-accent)" stroke-width="1.5" />
    <text x="187" y="42" text-anchor="middle" font-size="12.5" font-weight="600" fill="var(--text-strong)">fork() 一次调用</text>
    <rect x="280" y="22" width="142" height="32" rx="6" fill="var(--surface-subtle)" stroke="var(--color-ink-800)" stroke-width="1.2" />
    <text x="351" y="42" text-anchor="middle" font-size="12" fill="var(--text-body)">返回子 PID (&gt; 0)</text>
    <rect x="486" y="22" width="186" height="32" rx="6" fill="var(--surface-subtle)" stroke="var(--color-accent)" stroke-width="1.5" />
    <text x="579" y="42" text-anchor="middle" font-size="12" font-weight="600" fill="var(--text-strong)">waitpid() 回收内核残骸</text>
    <path d="M 187 54 L 187 124 L 222 124" fill="none" stroke="var(--color-accent)" stroke-width="1.6" marker-end="url(#proc-arr)" />
    <text x="16" y="128" font-size="12" font-weight="600" fill="var(--color-accent)">子进程 (Child)</text>
    <text x="132" y="96" font-size="11" fill="var(--text-body)">COW 写时复制</text>
    <rect x="226" y="108" width="108" height="32" rx="6" fill="var(--surface-subtle)" stroke="var(--color-ink-800)" stroke-width="1.2" />
    <text x="280" y="128" text-anchor="middle" font-size="12" fill="var(--text-strong)">返回 0</text>
    <line x1="334" y1="124" x2="362" y2="124" stroke="var(--color-accent)" stroke-width="1.5" marker-end="url(#proc-arr)" />
    <rect x="366" y="108" width="136" height="32" rx="6" fill="var(--surface-subtle)" stroke="var(--color-ink-800)" stroke-width="1.2" />
    <text x="434" y="128" text-anchor="middle" font-size="12" fill="var(--text-strong)">execve() 替换映像</text>
    <line x1="502" y1="124" x2="530" y2="124" stroke="var(--color-accent)" stroke-width="1.5" marker-end="url(#proc-arr)" />
    <rect x="534" y="108" width="138" height="32" rx="6" fill="var(--surface-subtle)" stroke="var(--color-ink-700)" stroke-width="1.3" />
    <text x="603" y="128" text-anchor="middle" font-size="12" font-weight="600" fill="var(--text-strong)">exit() → 僵尸态 Z</text>
    <line x1="579" y1="108" x2="579" y2="58" stroke="var(--color-accent)" stroke-width="1.5" stroke-dasharray="4 3" marker-end="url(#proc-arr)" />
    <text x="634" y="86" text-anchor="middle" font-size="11" fill="var(--text-body)">正常回收</text>
    <rect x="16" y="176" width="332" height="84" rx="8" fill="var(--surface-subtle)" stroke="var(--color-ink-800)" stroke-width="1.2" />
    <text x="30" y="200" font-size="12.5" font-weight="600" fill="var(--text-strong)">僵尸进程（Zombie）：子先死，父不管</text>
    <text x="30" y="222" font-size="12" fill="var(--text-body)">子进程已终止，但父进程未调 wait/waitpid；</text>
    <text x="30" y="242" font-size="12" fill="var(--text-body)">PCB 退出状态滞留内核进程表，占 PID 资源。</text>
    <rect x="372" y="176" width="332" height="84" rx="8" fill="var(--surface-subtle)" stroke="var(--color-ink-800)" stroke-width="1.2" />
    <text x="386" y="200" font-size="12.5" font-weight="600" fill="var(--text-strong)">孤儿进程（Orphan）：父先死，子还活</text>
    <text x="386" y="222" font-size="12" fill="var(--text-body)">父进程先退出，内核将子进程过继给 init / PID 1</text>
    <text x="386" y="242" font-size="12" fill="var(--text-body)">（或 subreaper），待其结束后由新父进程回收。</text>
  </svg>
</figure>

### 10.1 僵尸 vs 孤儿（镜像对照）

| | 正向：子先死 | 反向：父先死 |
|---|---|---|
| 谁先死 | 子进程 exit，父 while(1) 不收 | 父进程先死，子进程还活着 |
| 死者状态 | **僵尸 Zombie**：退出状态留在进程表，ps 显示 `<defunct>` | 父进程直接被它自己的父进程收尸 |
| 活着的一方 | 父进程继续跑 | 子进程变**孤儿 orphan**，被 init/systemd 收养，继续正常活 |
| 最终收尸 | kill 父进程 → init 接手收养并收尸 | 养父 init 在孤儿死亡时收尸；僵尸孤儿被立刻清理 |

> **关键事实：僵尸杀不死**。SIGKILL 对僵尸无效——它已经死过了。清掉僵尸只有两条路：父进程 wait，或杀掉父进程（换 init 来收）。

### 10.2 child_status 输出参数与宏拆包

child_status 是**输出参数**（传 NULL 表示不要状态）：自己声明 `int status`，把地址传给 wait，wait 往里塞一个**打包好的位编码**。编码不能直接读，用 `<sys/wait.h>` 的宏拆包：

```c
if (WIFEXITED(status))          /* 正常退出吗(exit/main return) */
    code = WEXITSTATUS(status); /* 取退出码(0-255) */
if (WIFSIGNALED(status))        /* 被信号杀死吗 */
    sig = WTERMSIG(status);     /* 哪个信号干的 */
```

比喻：wait 是快递员，child_status 是你家信箱的地址；包裹是加密的，宏是解密器。

### 10.3 fork9 里 CT 为何钉死在 HC 之后

```c
void fork9() {
    int child_status;
    if (fork() == 0) {
        printf("HC\n");
        exit(0);
    } else {
        printf("HP\n");
        wait(&child_status);
        printf("CT\n");
    }
    printf("Bye\n");
}
```

父进程路径是 HP → wait → CT，而 wait 会**阻塞到子进程终止**才返回；子进程终止前必然已打印 HC。约束链：`HC ⟶ 子进程 exit ⟶ wait 返回 ⟶ CT`——CT 被钉死在 HC 之后。而 HP 与 HC 之间**没有**任何约束（并发，顺序随机）。这就是「部分序」：图里连了边的必须守序，没连边的自由。

### 10.4 envp 是进程的出厂配置单

- envp = 环境变量列表：一组 `"NAME=value"` 字符串（USER=droh、PWD=/usr/droh、PATH=...）。
- execve 把它**原样传给新程序**：栈结构图中 envp 指向这些串，全局变量 environ 也指向它，之后 `getenv("PATH")` 即可查询。
- 每敲一个 shell 命令，shell 就是 `fork → execve(命令, argv, environ)`——环境就这样一路遗传。

**为什么 fork 和 execve 要分开？** server 场景：主服务器 fork 一堆子进程副本跑相同代码，无需换程序。两步分离允许**在中间插代码**——`ls > out.txt` 就是 fork → 子进程先重定向 fd 1 → 再 execve。Unix 哲学：机制与策略分离。

### 10.5 execve 与新程序启动栈结构

```c
int execve(char *filename, char *argv[], char *envp[])
```

在当前进程内运行不同的程序（换程序不换进程）。一次调用**成功绝不返回**，除非出错（文件不存在等，返回 -1 并设置 errno）。

新程序启动时的栈结构（CSAPP Figure 8.25）：

```
栈顶(高地址)  Null 结尾的环境变量字符串
              Null 结尾的命令行参数字符串
              envp[n] == NULL
              envp[0]
              argv[argc] == NULL
              argv[0]
              stack frame for libc_start_main
栈底(低地址)  future stack frame for main
```

寄存器传递：`argc（%rdi）、argv（%rsi）、envp（%rdx）`；全局变量 environ 指向 envp[0]——libc_start_main 用这套寄存器调用你的 main。

**焊接点**：execve 启动新程序时 argc 在 %rdi、argv 在 %rsi、envp 在 %rdx——与 syscall 参数约定 %rdi/%rsi/%rdx 是**同一套 ABI**。区别只在方向：syscall 是你调用内核（%rax 放调用号），execve 启动是 libc_start_main 调用你的 main。同一套寄存器排布，双向使用。

### 10.6 shell 执行命令的标准模板

```c
if ((pid = fork()) == 0) {              /* 子进程运行新程序 */
    if (execve(myargv[0], myargv, environ) < 0) {
        printf("%s: Command not found.\n", myargv[0]);
        exit(1);                         /* 出错退出 */
    }
}
```

shell 骨架（CSAPP shell.c）：

```c
int main() {
    char cmdline[MAXLINE];
    while (1) {
        /* read */
        printf("> ");
        fgets(cmdline, MAXLINE, stdin);
        if (feof(stdin))
            exit(0);
        /* evaluate */
        eval(cmdline);
    }
}
```

---

## 十一、printf 三级火箭与写时复制

### 11.1 printf 的三级火箭（本轮最大盲区）

```
用户态缓冲区(FILE内部) → write 系统调用 → 终端
printf("hello")   ← 没有换行符
```

- stdout 连**终端**时是**行缓冲**：遇 `\n` 才真正发送；无 `\n` 的 "hello" 只是躺在用户态缓冲区里（缓冲区 malloc 在堆上）。
- fork 复制地址空间 = **连缓冲区一起复制**，子进程手里也攥着一份 hello；父子各自 exit → fflush → 各发一份。

四个变体对照：

| 变体 | 输出次数 | 原因 |
|---|---|---|
| fork 后 printf("hello\n") | 2 次 | 父子各自打印各自的新内容 |
| printf("hello") 后 fork（无 \n） | **2 次（hellohello）** | 复制了「没发出的」缓冲区 |
| printf("hello\n") 后 fork（有 \n） | 1 次 | fork 前缓冲已被 \n 清空，无可复制 |
| 重定向到文件（全缓冲）+ 有 \n | 可能 2 次 | 文件是全缓冲，\n 不触发发送，缓冲区仍被复制 |

### 11.2 写时复制（COW，Copy-on-Write）

fork 并不真的复制物理内存：父子页表指向**同一批物理页**，全标只读；**谁先写，谁触发 protection fault，内核才复制那一页**给写者。所以 fork 极快，代价按需支付——这也解释了「separate copy」与「地址空间相同」为何能同时成立。

---


<details class="os-fold">
<summary>展开查看：六轮自测批改记录与三批笔记勘误汇总</summary>

## 十二、六轮考察与批改记录

> 批改符号：✓ 正确、△ 部分正确、✗ 错误。所有 △ 与 ✗ 均已当轮精讲纠正，此处存档供复习定位。

### 第一轮：ECF 地基概念

| 题目 | 作答 | 批改 |
|---|---|---|
| malloc 与 *p = 42 的 CPU 状态 | 两行都需要内核代劳 | ✗ 写内存是纯用户态 store；malloc 仅在堆不足时才陷入。追问已纠正 |
| 异常表硬件/OS 分工 | OS 初始化表，CPU 保存 PC 查表跳 handler；追问异常号来源 | ✓ 同步异常号硬件固定映射；中断号由设备上报 |
| 同步异常的本质 | 程序内部出现的问题 | △ 本质是与指令绑定、可复现；追问「除零重跑」答对 ✓ |

### 第二轮：四分类判别（考为什么）

| 题目 | 作答 | 批改 |
|---|---|---|
| 哪个场景是异步异常 | 磁盘 DMA 完成通知——与当前指令无关 | ✓ |
| 缺页修复后为何重执行 I_current | 修的是条件，指令未完成使命 | ✓ |
| trap 为何返回 I_next | 传话使命已完成；自行推出「返回 I_current 会无限循环」 | ✓ 反向推论加分 |
| 往只读页写 | fault 不可恢复，终止 | ✓ |

### 第三轮：案例应用

| 题目 | 作答 | 批改 |
|---|---|---|
| a[5000] 的死亡链条 | movl → fault → handler 查账 → SIGSEGV → 终止 | ✓ |
| SIGSEGV 的本质 | 选择正确；但解释为「OS 传信号给 CPU」 | △ 信号接收方是进程不是 CPU；终止由内核代码执行 |
| 为何同一异常 | CPU 只能初步判断读取不到，交给 OS 判断越界 | ✓ 硬件看页表 present/权限位 |

### 第四轮：易错陷阱

| 题目 | 作答 | 批改 |
|---|---|---|
| a[5000] 真实结局 | 可能污染其他数据；追问「为何有权限写别的数据」 | ✓ 讲透：保护粒度是页不是变量，C 无运行时边界检查 |
| 1.0/0.0 | 选对但不懂原理 | ✓ 补原理：IEEE 754 inf/NaN 合法答案，整数无解才抛 #DE |
| 无定时器中断会怎样 | 死循环霸占 CPU | ✓ 补：调度决策、系统时间、超时检测 |

### 第五轮：进程世界观（第二批 6 张）

| 题目 | 作答 | 批改 |
|---|---|---|
| 进程与程序关系 | 程序静止（exe），进程是运行实例，一对多 | ✓ 「前端后端」应改为前台/后台 |
| 两大幻觉的实现机制 | 上下文切换 + 虚拟内存，自发用 fault 解释虚拟内存 | ✓ 跨章节迁移 |
| 定时器夺权后靠什么换人 | fork？ | △ 是上下文切换。fork=造人，切换=换人上场 |
| fork 返回值 | 两次返回，父得子 pid，子得 0，错得 -1 | ✓ 精确化：-1 由父进程返回 |
| 进程状态 | 不懂 | ✗ 当轮精讲：三状态 → 五状态 |
| 内核的运行方式 | 寄生虫比喻 | ✓ 精准；补：干完活回原进程或被换人 |

### 第六轮：C 组（P15 后半任务单）

| 题目 | 作答 | 批改 |
|---|---|---|
| fork 后 printf 次数 | 两次，一次调用返回两次 | ✓ |
| printf("hello") 后 fork（无 \n） | 一次 | ✗ 答案是 2 个：缓冲区被复制（见第十一章精讲） |
| write 寄存器摆放 / main 启动时 | 参数就是 1、buf、n | △ %rax=调用号两次未答，升级为头号欠账；main 启动时 %rdi/%rsi/%rdx 装 argc/argv/envp |
| 为何子进程不可能返回 -1 | 要么 0 要么 pid | △ 根因：fork 失败 = 子进程从未被创建 |
| 不 waitpid 剩什么 / 父先死 | 僵尸占内存空间；父死才清理 | △ 前半对；后半机制是孤儿→init 收养→收尸 |
| 四调用返回次数表 | fork=2、exit=永不、wait=1（execve 没答） | △ execve：成功 0 次返回，失败 1 次（-1） |

---

## 十三、三批笔记勘误汇总

| 批次 | 位置 | 修正 |
|---|---|---|
| 第一批 | 笔记 1 | 定时器 stop → goes off（周期性触发） |
| 第一批 | 笔记 2 | faults 的「re-execute \| aborts」是结局二选一，非并列 |
| 第一批 | 笔记 4 | SIGSEGV 的默认动作是终止进程，不是「打印信息」 |
| 第二批 | 笔记 4 | fork 返回的是子进程 **PID** 不是「状态信息」；漏记子返回 0、父错返回 -1 |
| 第二批 | 笔记 4/5 | exit(0) → exit(1)（0 表示成功，原书坏习惯） |
| 第二批 | 笔记 6 | 收到 signal → terminate 应为「默认动作为终止且未被捕获」；SIGSTOP 是停不是死 |
| 第二批 | 笔记 2 | Stack 高地址向下长，Heap 低地址向上长，中间大空隙 |
| 第二批 | 笔记 1 | context switch 只实现幻觉①（独占 CPU）；幻觉②由虚拟内存实现 |
| 第三批 | 695/698 图示 | environ 应指向 envp[0]；myargv[0]→/bin/ls、[1]→-lt、[2]→/usr/include 顺序画反 |
| 第三批 | 700 Summary | 四分类遗漏 abort，只剩三个 |
| 第三批 | 693 wait | 返回类型 pid_t；头文件 sys/wait.h |
| 第三批 | 701 Summary | execve 的 "(normally)" 可去掉——成功绝不返回 |

---

</details>

## 十四、进程生命线知识谱系图

以 demo 程序从「不存在」到「死亡」的时间线为主干，六轮考察结果标注其上：✓ 牢固、△ 已纠正待巩固、✗ 未学。

```
【站0 开机】异常表+IDTR ✓        【节拍器】定时器中断 ✓
【站1 加载】映射建立、物理页未给（demand paging 伏笔）
【站2 a[500]】 fault → 调零/调页 → 重执行 ✓
【站3 a[5000]】三岔口：污染 / 段错误 / 保护故障 ✓
              └ SIGSEGV = 内核写给进程的信 △（P16 根治）
【站4 malloc】堆够 = 用户态；不够 = brk/mmap 陷阱 ✓
【站5 *p=42】 无异常反衬：内核不在场 ✓
【站6 write】 trap 完整协作 ✓
══════ 第三轮铺完：fork / execve / 回收 ══════
【站7 深入】fork
  ├ 一次调用两次返回 ✓✓    ├ 进程图/拓扑排序 ✓
  ├ 嵌套fork(2^n) ✓        ├ printf次数题 △（缓冲刚讲）
  └ COW写时复制 △（已补讲）
【站8 execve】
  ├ 换壳不换pid/成功绝不返回 ✓
  ├ 栈结构图（argc/argv/envp ABI）✓
  ├ envp=environ 环境遗传 ✓（疑问已解）
  └ fork/execve分离设计 ✓（服务器场景自答对）
【站9 回收】
  ├ 僵尸=尸骸占进程表项、kill杀不死 ✓
  ├ 孤儿→init收养→收尸 △（需巩固）
  ├ child_status输出参数+宏拆包 ✓（疑问已解）
  └ wait同步：CT钉死在HC后 ✓（fork9疑问已解）
【头号欠账】syscall约定 %rax=调用号 ✗✗（两次未答）
【站10 信号】✗ —— P16 下一站
```

**主干启示**：✓ 集中在站⓪—⑥（单个进程内部）与站⑦—⑨（fork/execve/回收）；站⑩（信号）是最后一站，通向 P16。

---

## 十五、带题看视频任务单与后续计划

### 已完成：P15 后半任务单（A/B/C 三组）

**A 组 · 观看前热身**：fork 是否完整复制内存？父子从哪行分道扬镳？
**B 组 · 观察题**：child 的 stack 画了什么、fork 返回值局部变量、写时复制何时发生、execve 后哪些换了哪些没换。
**C 组 · 自测（已回收，批改见第十二节）**：printf 次数、寄存器摆放、fork -1 根因、僵尸与孤儿、四调用返回次数表。

### 下一站：P16（Lecture 15 Signals）带题清单

1. 信号到达的时机为什么是「内核态返回用户态的前夕」？（把站③ 的 SIGSEGV 线收进来）
2. pending / blocked 两个位向量怎么协作决定「信号何时被处理」？
3. handler 执行期间，同种信号再来一次会怎样？
4. SIGKILL 和 SIGSTOP 为什么无法被捕获或阻塞？
5. signal 函数为什么「设置一次只保证一次」？（SA_RESTART / 可移植性问题）
6. 旧账清算题：kill(pid, sig) 是系统调用——执行 syscall 指令前 %rax 放什么？

### 动手实验（治三个 △）

**实验 A · hellohello（治 printf 缓冲）**：

```c
#include <stdio.h>
#include <unistd.h>
int main() {
    printf("hello");
    fork();
    return 0;          /* return 触发 exit → fflush */
}
```

变体：`printf("hello\n")`；`./a.out > out.txt` 重定向看全缓冲效果。

**实验 B · 孤儿收养可视化（治孤儿 △）**：

```c
#include <stdio.h>
#include <unistd.h>
int main() {
    pid_t pid = fork();
    if (pid == 0) {
        printf("child %d, parent=%d\n", getpid(), getppid());
        sleep(20);
        printf("child awake, parent now=%d\n", getppid());
        return 0;
    }
    printf("parent %d exiting\n", getpid());
    return 0;          /* 父进程立刻退出 → 子进程成孤儿 */
}
```

第二行输出的 getppid() 会从父 pid 变成 1（或 systemd 的 pid）——被 init 收养的可视化证据。

**实验 C · 僵尸观察**：

```c
#include <stdio.h>
#include <unistd.h>
#include <stdlib.h>
int main() {
    if (fork() == 0) { printf("child exit\n"); exit(0); }
    printf("parent sleeping...\n");
    sleep(60);         /* 父进程不收尸 */
    return 0;
}
```

另开终端 `ps -el | grep Z`（状态列 Z = 僵尸，`ps` 显示 `<defunct>`）；`kill -9` 僵尸无效；60 秒后父进程退出，僵尸消失。

### CMU 官方练习与 ShellLab 预告

- **教材 Practice Problem 8.1–8.4**：fork 输出次数/顺序/进程数/并发输出（用进程图拓扑排序做）。
- **ShellLab（tsh，tiny shell）**：第 8 章毕业考试，排在 Signals + System I/O 之后。要实现 jobs、前后台切换、ctrl-C 杀前台作业、SIGCHLD 回收、fg/bg——每一项都是信号。handout 在 csapp.cs.cmu.edu/3e/ 可下载 self-study 版。

**路线图**：

```
现在：三个实验 + 官方练习（1-2 天）
  ↓
P16 信号（站⑩，第 8 章闭环）
  ↓
P17 System I/O（第 10 章）
  ↓
ShellLab（第 8+10 章联合毕业考）
```

---


<details class="os-fold">
<summary>展开查看：附录 · 三批手写笔记主题索引</summary>

## 附录：三批手写笔记主题索引

### 第一批（4 张）：异常基础
- A1：异常分类（asynchronous/synchronous）与中断（interrupt pin、DMA、定时器）
- A2：同步异常（trap/fault/abort）
- A3：系统调用与缺页故障示例（a[500]）
- A4：无效内存引用（a[5000]）与课程大纲

### 第二批（6 张）：进程世界观
- B1：进程定义与两大抽象（逻辑控制流 / 私有地址空间）
- B2：多处理的幻觉（Multiprocessing: The illusion）
- B3：并发进程与上下文切换
- B4：系统调用错误处理（-1 + errno + 必查返回值）
- B5：错误报告函数与包装函数（unix_error / Fork）
- B6：getpid、进程三状态、终止三原因、exit 永不返回

### 第三批（16 张）：fork / execve / 回收
- C1：Creating Processes（fork 基础语义）
- C2：fork Example（x=1 示例）
- C3：进程图（Process Graphs / 拓扑排序）
- C4：fork 示例进程图 + fork2 可行/不可行输出
- C5：嵌套 fork 的进程图（2^n）
- C6：Reaping Child Processes（回收）
- C7：Zombie Example（僵尸示例）
- C8：Wait: Synchronizing with Children（同步）
- C9：fork9 示例与 wait 同步进程图
- C10/C11：execve——加载并运行程序（同页两次拍摄）
- C12：新程序启动时的栈结构
- C13：execve Example（fork + execve 模板）
- C14：为什么要分开 fork 和 execve
- C15/C16：Summary（总结）

---

> 本文档由三轮「看视频 → 手写笔记 → AI OCR → 考察批改 → 精讲 → 谱系更新」迭代沉淀而成。配套 PDF 版本与生成脚本（reportlab）保存在本地工作区，可重复生成。下一站：P16 信号，站⑩ 铺完即第 8 章 ECF 整章闭环。

</details>

