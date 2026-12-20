typedef unsigned int uint32_t;

extern int kw_module_print(const char *message);
extern int __cxa_atexit(
    void (*function)(void *),
    void *argument,
    void *dso_handle
);

volatile uint32_t trapping_count;
volatile uint32_t surviving_count;

static void surviving_destructor(void *argument)
{
    (void)argument;

    surviving_count++;
    kw_module_print("Explicit surviving destructor executed.");
}

static void trapping_destructor(void *argument)
{
    (void)argument;

    trapping_count++;
    kw_module_print("Explicit trapping destructor will trap.");

    __builtin_trap();
}

int module_init(void)
{
    kw_module_print("Registering two explicit destructors.");

    if (__cxa_atexit(
            surviving_destructor,
            (void *)0,
            (void *)0) != 0) {
        return -1;
    }

    if (__cxa_atexit(
            trapping_destructor,
            (void *)0,
            (void *)0) != 0) {
        return -1;
    }

    return -1;
}

uint32_t module_get_trapping_count(void)
{
    return trapping_count;
}

uint32_t module_get_surviving_count(void)
{
    return surviving_count;
}

void module_exit(void)
{
    kw_module_print("module_exit() completed successfully.");
}
