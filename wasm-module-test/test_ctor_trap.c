typedef unsigned int uint32_t;

extern int kw_module_print(const char *message);

volatile uint32_t module_value = 100;

__attribute__((constructor))
static void module_constructor(void)
{
    module_value += 10;

    kw_module_print("Constructor-trap test: constructor will trap.");

    __builtin_trap();
}

__attribute__((destructor))
static void module_destructor(void)
{
    kw_module_print("ERROR: unregistered destructor executed.");
}

uint32_t module_get_value(void)
{
    return module_value;
}
