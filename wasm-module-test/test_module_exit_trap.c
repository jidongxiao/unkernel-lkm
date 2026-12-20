typedef unsigned int uint32_t;

extern int kw_module_print(const char *message);

volatile uint32_t module_value = 100;
volatile uint32_t trapping_destructor_count;
volatile uint32_t surviving_destructor_count;

__attribute__((constructor))
static void module_constructor(void)
{
    module_value += 10;
    kw_module_print("Exit-trap constructor executed.");
}

__attribute__((destructor))
static void surviving_destructor(void)
{
    surviving_destructor_count++;

    kw_module_print("Surviving destructor executed.");
}

__attribute__((destructor))
static void trapping_destructor(void)
{
    trapping_destructor_count++;

    kw_module_print("Trapping destructor will trap.");

    __builtin_trap();
}

int module_init(void)
{
    kw_module_print("Exit-trap module_init() succeeded.");
    return 0;
}

void module_exit(void)
{
    kw_module_print("Exit-trap module_exit() will trap.");
    __builtin_trap();
}

uint32_t module_get_value(void)
{
    return module_value;
}

uint32_t module_get_trapping_destructor_count(void)
{
    return trapping_destructor_count;
}

uint32_t module_get_surviving_destructor_count(void)
{
    return surviving_destructor_count;
}
